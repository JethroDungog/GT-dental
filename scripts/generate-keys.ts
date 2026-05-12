import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Generates an RS256 keypair and saves them to the /keys directory.
 * Run once before starting the server for the first time.
 */
async function generateKeys() {
  const keysDir = path.resolve(process.cwd(), 'keys');
  fs.mkdirSync(keysDir, { recursive: true });

  const privatePath = path.join(keysDir, 'private.pem');
  const publicPath = path.join(keysDir, 'public.pem');

  if (fs.existsSync(privatePath) && fs.existsSync(publicPath)) {
    console.log('✅ Keys already exist. Delete them and re-run to regenerate.');
    return;
  }

  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  fs.writeFileSync(privatePath, privateKey, { mode: 0o600 });
  fs.writeFileSync(publicPath, publicKey, { mode: 0o644 });

  console.log(`✅ Keys generated:`);
  console.log(`   Private: ${privatePath}`);
  console.log(`   Public:  ${publicPath}`);
  console.log('\n⚠️  Keep private.pem SECRET — never commit it to version control!');
}

generateKeys().catch(console.error);
