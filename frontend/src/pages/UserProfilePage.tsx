import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { api, extractErrorMessage, setCsrfToken } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmNewPassword?: string;
}

export function UserProfilePage() {
  const { user, expiresAt, refreshSession } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<PasswordFieldErrors>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const passwordChecks = [
    { label: '10+ characters', ok: newPassword.length >= 10 },
    {
      label: 'Upper & lowercase',
      ok: /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword),
    },
    { label: 'At least 1 number', ok: /[0-9]/.test(newPassword) },
    { label: 'Special character', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];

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

  const resetPasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordFieldErrors({});
    setPasswordError(null);
    setPasswordSuccess(null);
  };

  const validatePasswordForm = (): boolean => {
    const errors: PasswordFieldErrors = {};

    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 10) {
      errors.newPassword = 'Password must be at least 10 characters long.';
    } else if (newPassword.length > 128) {
      errors.newPassword = 'Password must not exceed 128 characters.';
    } else if (!/[A-Z]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one uppercase letter.';
    } else if (!/[a-z]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one lowercase letter.';
    } else if (!/[0-9]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one number.';
    } else if (!/[^A-Za-z0-9]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one special character.';
    } else if (currentPassword && newPassword === currentPassword) {
      errors.newPassword = 'New password must be different from your current password.';
    }

    if (!confirmNewPassword) {
      errors.confirmNewPassword = 'Please confirm your new password.';
    } else if (newPassword && confirmNewPassword !== newPassword) {
      errors.confirmNewPassword = 'Passwords do not match.';
    }

    setPasswordFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changingPassword) return;

    setPasswordError(null);
    setPasswordSuccess(null);

    if (!validatePasswordForm()) {
      return;
    }

    setChangingPassword(true);
    try {
      const res = await api.patch<{
        message: string;
        csrfToken: string;
        expiresAt: string;
      }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });

      if (res.data.csrfToken) {
        setCsrfToken(res.data.csrfToken);
      }
      await refreshSession();

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordFieldErrors({});
      setPasswordSuccess(
        'Password changed successfully. All other active sessions have been signed out.'
      );
    } catch (err) {
      setPasswordError(extractErrorMessage(err, 'Failed to change password.'));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <Layout
      title="Settings"
      subtitle="Manage your Auvault account details, password, and active session"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Account Settings */}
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

        {/* Change Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand-primary" />
              <span>Change Password</span>
            </CardTitle>
            <CardDescription>
              Update your password. Changing your password invalidates all other active sessions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {passwordError && (
              <Alert variant="danger" className="mb-4">
                {passwordError}
              </Alert>
            )}
            {passwordSuccess && (
              <Alert variant="success" className="mb-4">
                {passwordSuccess}
              </Alert>
            )}

            <form onSubmit={handleChangePassword} noValidate className="space-y-4">
              <div>
                <label
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                  htmlFor="currentPassword"
                >
                  Current Password
                </label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (passwordFieldErrors.currentPassword) {
                        setPasswordFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                      }
                    }}
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    className="pr-10"
                    disabled={changingPassword}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
                    aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {passwordFieldErrors.currentPassword && (
                  <p className="mt-1 text-xs font-medium text-status-error">
                    {passwordFieldErrors.currentPassword}
                  </p>
                )}
              </div>

              <div>
                <label
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                  htmlFor="newPassword"
                >
                  New Password
                </label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordFieldErrors.newPassword) {
                        setPasswordFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                      }
                    }}
                    placeholder="Create a strong new password"
                    autoComplete="new-password"
                    className="pr-10"
                    disabled={changingPassword}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {passwordFieldErrors.newPassword && (
                  <p className="mt-1 text-xs font-medium text-status-error">
                    {passwordFieldErrors.newPassword}
                  </p>
                )}
                <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                  {passwordChecks.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-1.5 ${
                        c.ok ? 'text-status-success' : 'text-ink-secondary'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <label
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                  htmlFor="confirmNewPassword"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <Input
                    id="confirmNewPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => {
                      setConfirmNewPassword(e.target.value);
                      if (passwordFieldErrors.confirmNewPassword) {
                        setPasswordFieldErrors((prev) => ({
                          ...prev,
                          confirmNewPassword: undefined,
                        }));
                      }
                    }}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className="pr-10"
                    disabled={changingPassword}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {passwordFieldErrors.confirmNewPassword && (
                  <p className="mt-1 text-xs font-medium text-status-error">
                    {passwordFieldErrors.confirmNewPassword}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" disabled={changingPassword}>
                  {changingPassword ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Changing Password...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Change Password</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetPasswordForm}
                  disabled={changingPassword}
                >
                  Reset
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Active Session */}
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
