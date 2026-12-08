import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  FileCheck2,
  Lock,
  ShieldBan,
  ShieldCheck,
} from 'lucide-react';
import { TrustVaultLogo } from '@/components/TrustVaultLogo';
import { useAuth } from '@/context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  const features = [
    {
      icon: Lock,
      title: 'Private Vault & SHA-256 Integrity',
      description:
        'Files are validated via magic-byte signatures, assigned randomized storage keys, fingerprinted with SHA-256 checksums, and never exposed on public URLs.',
      accent: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      icon: FileCheck2,
      title: 'Server-Side Access Control',
      description:
        'Every view, download, share, and delete request is verified against live MongoDB permissions with centralized backend authorization.',
      accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
    {
      icon: ShieldBan,
      title: 'Immediate Access Revocation',
      description:
        'Revoke recipient permissions at any moment. Subsequent view or download requests are rejected immediately with HTTP 403.',
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      icon: Activity,
      title: 'Tamper-Evident Audit Chain',
      description:
        'Every security event is recorded in an append-only MongoDB log linked by a cryptographic SHA-256 hash chain with full integrity verification.',
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-white">
      {/* Navbar */}
      <header className="border-b border-slate-800/80 bg-navy-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <TrustVaultLogo />
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-navy-800 hover:text-white"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.18),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(124,58,237,0.16),transparent_45%)]" />
        <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            Your Documents. Your Control. Your Security.
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Securely Share What Matters.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            TrustVault protects confidential documents with private storage, strict server-side
            authorization, granular View vs. Download permissions, instant revocation, and a
            cryptographically verifiable audit trail.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition hover:from-blue-500 hover:to-violet-500"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-navy-900 px-7 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-navy-800 hover:text-white"
            >
              Login to Vault
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-800 bg-navy-900/90 p-6 shadow-lg transition hover:border-slate-700"
              >
                <div
                  className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${feat.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-white">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
