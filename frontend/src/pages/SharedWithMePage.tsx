import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, FolderOpen } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, extractErrorMessage } from '@/lib/api';
import { formatBytes, formatDateTime, getFileTypeLabel } from '@/lib/utils';
import { SharedDocumentItem } from '@/types';

export function SharedWithMePage() {
  const [items, setItems] = useState<SharedDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ sharedDocuments: SharedDocumentItem[] }>('/documents/shared-with-me')
      .then((res) => setItems(res.data.sharedDocuments))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load shared documents.')))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (item: SharedDocumentItem) => {
    setError(null);
    try {
      const res = await api.get(`/documents/${item.document.id}/download`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(res.data as Blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = item.document.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractErrorMessage(err, 'Download denied or failed.'));
    }
  };

  return (
    <Layout
      title="Shared With Me"
      subtitle="Documents shared with your account, verified server-side"
    >
      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-brand-primary" />
            <span>Active Shared Documents</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-10 text-center text-sm text-ink-secondary">
              Loading shared documents...
            </p>
          ) : items.length === 0 ? (
            <div className="py-12 text-center">
              <FolderOpen className="mx-auto h-10 w-10 text-ink-secondary/50" />
              <p className="mt-3 text-sm font-medium text-ink-primary">
                No active shared documents
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Documents shared with you by other Auvault users will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-ink-secondary">
                  <tr>
                    <th className="py-3 pr-4">Document</th>
                    <th className="py-3 pr-4">Owner</th>
                    <th className="py-3 pr-4">Permission</th>
                    <th className="py-3 pr-4">Shared Date</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => (
                    <tr key={item.shareId} className="transition-colors hover:bg-canvas/70">
                      <td className="py-3.5 pr-4">
                        <Link
                          to={`/documents/${item.document.id}`}
                          className="font-semibold text-ink-primary hover:text-brand-primary"
                        >
                          {item.document.title}
                        </Link>
                        <div className="text-xs text-ink-secondary">
                          {getFileTypeLabel(item.document.mimeType, item.document.originalFilename)}{' '}
                          · {formatBytes(item.document.fileSize)}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-ink-primary">{item.owner.name}</div>
                        <div className="text-xs text-ink-secondary">{item.owner.email}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={item.permission === 'DOWNLOAD' ? 'teal' : 'default'}>
                          {item.permission}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4 text-ink-secondary">
                        {formatDateTime(item.sharedAt)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant="success">Active</Badge>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/documents/${item.document.id}`}>
                            <Button variant="outline" size="sm">
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </Button>
                          </Link>
                          {item.permission === 'DOWNLOAD' && (
                            <Button size="sm" onClick={() => handleDownload(item)}>
                              <Download className="h-3.5 w-3.5" />
                              <span>Download</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}
