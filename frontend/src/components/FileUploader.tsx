import React, { useCallback, useRef, useState } from 'react';
import { Upload, X, FileText, Image, File } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { filesApi } from '../api/client';
import { useUIStore } from '../store/uiStore';

interface FileUploaderProps {
  patientId: string;
  appointmentId?: string;
  onSuccess?: () => void;
}

const FILE_TYPE_OPTIONS = ['XRAY', 'CONSENT', 'REFERRAL', 'LAB', 'OTHER'] as const;

function getFileIcon(mime: string) {
  if (mime.startsWith('image/')) return <Image className="w-4 h-4 text-blue-400" />;
  if (mime === 'application/pdf') return <FileText className="w-4 h-4 text-red-400" />;
  return <File className="w-4 h-4 text-slate-400" />;
}

export function FileUploader({ patientId, appointmentId, onSuccess }: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState<string>('OTHER');
  const inputRef = useRef<HTMLInputElement>(null);
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('No file selected');
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('fileType', fileType);
      if (appointmentId) fd.append('appointmentId', appointmentId);
      return filesApi.upload(patientId, fd);
    },
    onSuccess: () => {
      addToast({ type: 'success', title: 'File uploaded successfully' });
      setSelectedFile(null);
      queryClient.invalidateQueries({ queryKey: ['patient-files', patientId] });
      onSuccess?.();
    },
    onError: (err: Error) => {
      addToast({ type: 'error', title: 'Upload failed', message: err.message });
    },
  });

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) setSelectedFile(file);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200
          ${dragOver
            ? 'border-brand-500 bg-brand-600/10 shadow-glow'
            : 'border-surface-border hover:border-brand-600 hover:bg-surface-hover/30'}
        `}
      >
        <Upload className={`w-8 h-8 mx-auto mb-3 transition-colors ${dragOver ? 'text-brand-400' : 'text-slate-500'}`} />
        <p className="text-sm font-medium text-slate-300">
          {dragOver ? 'Drop file here' : 'Drag & drop or click to upload'}
        </p>
        <p className="text-xs text-slate-500 mt-1">PDF, JPEG, PNG, DICOM — max 50 MB</p>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm"
          onChange={handleFileChange}
        />
      </div>

      {/* Selected file preview */}
      {selectedFile && (
        <div className="card-sm flex items-center gap-3 animate-fade-in">
          {getFileIcon(selectedFile.type)}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-200 truncate">{selectedFile.name}</p>
            <p className="text-xs text-slate-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
          </div>
          <button onClick={() => setSelectedFile(null)} className="btn-ghost btn-sm p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* File type selector */}
      {selectedFile && (
        <div className="form-group animate-fade-in">
          <label className="label">File Type</label>
          <select
            className="select"
            value={fileType}
            onChange={(e) => setFileType(e.target.value)}
          >
            {FILE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      )}

      {/* Upload button */}
      {selectedFile && (
        <button
          className="btn-primary w-full animate-fade-in"
          disabled={uploadMutation.isPending}
          onClick={() => uploadMutation.mutate()}
          id="btn-upload-file"
        >
          {uploadMutation.isPending ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Uploading...
            </span>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Upload File
            </>
          )}
        </button>
      )}
    </div>
  );
}
