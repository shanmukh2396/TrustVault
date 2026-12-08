import React, { useState } from 'react';
import { ShieldCheck, UserCircle } from 'lucide-react';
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
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout
      title="User Profile & Session Security"
      subtitle="Manage your TrustVault identity and inspect your active server session"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-5 w-5 text-blue-600" />
              Account Details
            </CardTitle>
            <CardDescription>
              Email and authorization role are strictly governed by the backend database.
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
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Full Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <Input value={user?.email || ''} disabled />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <span className="text-sm font-medium text-slate-700">Role:</span>
                <Badge variant={user?.role === 'ADMIN' ? 'violet' : 'default'}>
                  {user?.role}
                </Badge>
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
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Active Security Session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-700">
            <div>
              <span className="font-medium">Member Since:</span>{' '}
              {user?.createdAt ? formatDateTime(user.createdAt) : '—'}
            </div>
            <div>
              <span className="font-medium">Session Expires:</span>{' '}
              {expiresAt ? formatDateTime(expiresAt) : '—'}
            </div>
            <p className="pt-2 text-xs text-slate-500">
              Your session uses an HTTP-only cookie with SHA-256 server-side token hashing and
              synchronizer CSRF protection.
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
