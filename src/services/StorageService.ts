import * as fs from 'fs';
import * as path from 'path';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';

// ─── Storage Interface ─────────────────────────────────────────────────────────

export interface UploadResult {
  storagePath: string;
  sizeBytes: number;
}

export interface StorageService {
  /**
   * Store a file and return the storage path.
   * @param fileBuffer - raw file contents
   * @param originalFilename - original filename (used to derive extension)
   * @param subDirectory - optional subdirectory (e.g. patient ID)
   */
  upload(
    fileBuffer: Buffer,
    originalFilename: string,
    subDirectory?: string
  ): Promise<UploadResult>;

  /**
   * Returns a readable stream for the stored file.
   */
  download(storagePath: string): Promise<NodeJS.ReadableStream>;

  /**
   * Deletes the stored file.
   */
  delete(storagePath: string): Promise<void>;

  /**
   * Returns true if the file exists.
   */
  exists(storagePath: string): Promise<boolean>;
}

// ─── Local Filesystem Implementation ─────────────────────────────────────────

export class LocalStorageService implements StorageService {
  private readonly basePath: string;

  constructor(basePath?: string) {
    this.basePath = path.resolve(basePath ?? env.LOCAL_STORAGE_PATH);
    // Ensure the directory exists
    fs.mkdirSync(this.basePath, { recursive: true });
  }

  async upload(
    fileBuffer: Buffer,
    originalFilename: string,
    subDirectory?: string
  ): Promise<UploadResult> {
    const ext = path.extname(originalFilename);
    const filename = `${uuidv4()}${ext}`;
    const dir = subDirectory
      ? path.join(this.basePath, subDirectory)
      : this.basePath;

    fs.mkdirSync(dir, { recursive: true });

    const fullPath = path.join(dir, filename);
    await fs.promises.writeFile(fullPath, fileBuffer);

    // Store as relative path for portability
    const storagePath = subDirectory ? `${subDirectory}/${filename}` : filename;

    return {
      storagePath,
      sizeBytes: fileBuffer.length,
    };
  }

  async download(storagePath: string): Promise<NodeJS.ReadableStream> {
    const fullPath = path.join(this.basePath, storagePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found: ${storagePath}`);
    }
    return createReadStream(fullPath);
  }

  async delete(storagePath: string): Promise<void> {
    const fullPath = path.join(this.basePath, storagePath);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  }

  async exists(storagePath: string): Promise<boolean> {
    const fullPath = path.join(this.basePath, storagePath);
    return fs.existsSync(fullPath);
  }
}

// ─── S3-Compatible Implementation (dormant until STORAGE_PROVIDER=s3) ─────────

export class S3StorageService implements StorageService {
  // Inject @aws-sdk/client-s3 dynamically to avoid bundling it when unused
  private client: any = null;

  private async getClient() {
    if (this.client) return this.client;
    // Dynamically imported to avoid hard dep when provider = local
    const { S3Client } = await import('@aws-sdk/client-s3' as any);
    this.client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION ?? 'us-east-1',
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
        secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
      },
    });
    return this.client;
  }

  async upload(
    fileBuffer: Buffer,
    originalFilename: string,
    subDirectory?: string
  ): Promise<UploadResult> {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3' as any);
    const ext = path.extname(originalFilename);
    const filename = `${uuidv4()}${ext}`;
    const key = subDirectory ? `${subDirectory}/${filename}` : filename;
    const client = await this.getClient();

    await client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: fileBuffer,
        ContentLength: fileBuffer.length,
      })
    );

    return { storagePath: key, sizeBytes: fileBuffer.length };
  }

  async download(storagePath: string): Promise<NodeJS.ReadableStream> {
    const { GetObjectCommand } = await import('@aws-sdk/client-s3' as any);
    const client = await this.getClient();
    const response = await client.send(
      new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: storagePath })
    );
    return response.Body as NodeJS.ReadableStream;
  }

  async delete(storagePath: string): Promise<void> {
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3' as any);
    const client = await this.getClient();
    await client.send(
      new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: storagePath })
    );
  }

  async exists(storagePath: string): Promise<boolean> {
    const { HeadObjectCommand } = await import('@aws-sdk/client-s3' as any);
    try {
      const client = await this.getClient();
      await client.send(
        new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: storagePath })
      );
      return true;
    } catch {
      return false;
    }
  }
}

// ─── Factory ───────────────────────────────────────────────────────────────────

export function createStorageService(): StorageService {
  if (env.STORAGE_PROVIDER === 's3') {
    console.log('📦 Using S3-compatible storage provider');
    return new S3StorageService();
  }
  console.log(`📁 Using local file storage at ${env.LOCAL_STORAGE_PATH}`);
  return new LocalStorageService();
}

// Singleton instance
export const storageService = createStorageService();
