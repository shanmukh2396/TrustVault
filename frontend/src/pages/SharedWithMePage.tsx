import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, FolderKey } from 'lucide-react';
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
      subtitle="Documents explicitly shared with your account, enforced server-side"
    >
      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKey className="h-5 w-5 text-violet-600" />
            Active Shared Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading shared documents...</p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No active documents are currently shared with you.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">Document</th>
                    <th className="py-3 pr-4">Owner</th>
                    <th className="py-3 pr-4">Permission</th>
                    <th className="py-3 pr-4">Shared Date</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.shareId} className="hover:bg-slate-50/80">
                      <td className="py-3.5 pr-4">
                        <Link
                          to={`/documents/${item.document.id}`}
                          className="font-semibold text-slate-900 hover:text-blue-600"
                        >
                          {item.document.title}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {getFileTypeLabel(item.document.mimeType, item.document.originalFilename)}{' '}
                          · {formatBytes(item.document.fileSize)}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-slate-800">{item.owner.name}</div>
                        <div className="text-xs text-slate-500">{item.owner.email}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={item.permission === 'DOWNLOAD' ? 'violet' : 'default'}>
                          {item.permission}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600">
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
                              View
                            </Button>
                          </Link>
                          {item.permission === 'DOWNLOAD' && (
                            <Button
                              variant="violet"
                              size="sm"
                              onClick={() => handleDownload(item)}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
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
