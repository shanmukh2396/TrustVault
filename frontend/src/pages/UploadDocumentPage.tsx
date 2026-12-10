import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Lock, Upload } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes } from '@/lib/utils';
import { DocumentItem } from '@/types';

const ALLOWED_EXTS = new Set(['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'png', 'jpg', 'jpeg']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export function UploadDocumentPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DocumentItem | null>(null);

  const selectFile = (candidate: File | null) => {
    setError(null);
    setUploadedDoc(null);
    if (!candidate) return;

    const ext = candidate.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.has(ext)) {
      setError('Unsupported format. Allowed: PDF, DOC, DOCX, TXT, XLS, XLSX, PNG, JPG, JPEG.');
      return;
    }
    if (candidate.size > MAX_SIZE_BYTES) {
      setError('File exceeds the maximum limit of 10 MB.');
      return;
    }

    setFile(candidate);
    if (!title) {
      setTitle(candidate.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0] || null;
    selectFile(dropped);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', title);
      if (description.trim()) {
        formData.append('description', description.trim());
      }
      formData.append('file', file);

      const res = await api.post<{ document: DocumentItem }>('/documents/upload', formData, {
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });

      setUploadedDoc(res.data.document);
      setFile(null);
      setTitle('');
      setDescription('');
      setProgress(100);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to upload document.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Layout
      title="Document Upload"
      subtitle="Files are validated by signature and stored privately in Auvault"
    >
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-brand-primary" />
              <span>Upload Confidential Document</span>
            </CardTitle>
            <CardDescription>
              Supported formats: PDF, DOC, DOCX, TXT, XLS, XLSX, PNG, JPG, JPEG (max 10 MB).
              Uploaded files stay private until you share them.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {error && (
              <Alert variant="danger" className="mb-4">
                {error}
              </Alert>
            )}

            {uploadedDoc && (
              <Alert variant="success" className="mb-5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      &ldquo;{uploadedDoc.title}&rdquo; uploaded privately.
                    </p>
                    <p className="break-all font-mono text-xs text-green-800">
                      SHA-256: {uploadedDoc.checksum}
                    </p>
                    <div className="flex gap-4 pt-1">
                      <Link
                        to={`/documents/${uploadedDoc.id}`}
                        className="text-xs font-semibold text-brand-primary underline"
                      >
                        Preview Document
                      </Link>
                      <Link
                        to={`/documents/${uploadedDoc.id}/sharing`}
                        className="text-xs font-semibold text-brand-primary underline"
                      >
                        Manage Sharing
                      </Link>
                    </div>
                  </div>
                </div>
              </Alert>
            )}

            <form onSubmit={handleUpload} className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  dragging
                    ? 'border-brand-primary bg-brand-light/40'
                    : 'border-line bg-canvas hover:border-brand-secondary'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.xls,.xlsx,.png,.jpg,.jpeg"
                  onChange={(e) => selectFile(e.target.files?.[0] || null)}
                />
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-brand-primary">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Drag and drop your file here, or click to browse
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Server verifies file signature bytes before saving
                </p>
              </div>

              {file && (
                <div className="flex items-center justify-between rounded-lg border border-line bg-canvas px-4 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-brand-primary" />
                    <span className="truncate font-medium text-ink-primary">{file.name}</span>
                  </div>
                  <span className="shrink-0 text-xs text-ink-secondary">
                    {formatBytes(file.size)}
                  </span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink-primary" htmlFor="title">
                  Document Title
                </label>
                <Input
                  id="title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Q4 Security Audit Report"
                />
              </div>

              <div>
                <label
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                  htmlFor="description"
                >
                  Description (Optional)
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes or handling instructions..."
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus-visible:border-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary"
                />
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-ink-secondary">
                    <span>Uploading and verifying signature...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full bg-brand-primary transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={uploading || !file}>
                <Upload className="h-4 w-4" />
                <span>{uploading ? 'Uploading...' : 'Upload Privately'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
