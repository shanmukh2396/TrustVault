import React, { useState } from 'react';
import { Settings, ShieldCheck } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { api, extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

export function UserProfilePage() {
  const { user, expiresAt, refreshSession } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await api.patch('/auth/profile', { name });
      await refreshSession();
      setSuccess('Settings updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout
      title="Settings"
      subtitle="Manage your Auvault account details and inspect your active session"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-brand-primary" />
              <span>Account Settings</span>
            </CardTitle>
            <CardDescription>
              Email and authorization role are strictly governed by the server.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="danger" className="mb-4">
                {error}
              </Alert>
            )}
            {success && (
              <Alert variant="success" className="mb-4">
                {success}
              </Alert>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink-primary">
                  Full Name
                </label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink-primary">
                  Email Address
                </label>
                <Input value={user?.email || ''} disabled />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <span className="text-sm font-medium text-ink-primary">Role:</span>
                <Badge variant={user?.role === 'ADMIN' ? 'teal' : 'default'}>{user?.role}</Badge>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-status-success" />
              <span>Active Session</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-ink-primary">
            <div>
              <span className="font-medium text-ink-secondary">Member Since:</span>{' '}
              {user?.createdAt ? formatDateTime(user.createdAt) : '—'}
            </div>
            <div>
              <span className="font-medium text-ink-secondary">Session Expires:</span>{' '}
              {expiresAt ? formatDateTime(expiresAt) : '—'}
            </div>
            <p className="pt-2 text-xs text-ink-secondary">
              Your session uses an HTTP-only cookie with SHA-256 server-side token hashing and
              CSRF protection on state-changing requests.
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
