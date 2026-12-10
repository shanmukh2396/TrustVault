import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  FileCheck2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AuvaultLogo } from '@/components/AuvaultLogo';
import { useAuth } from '@/context/AuthContext';

function CloudStorageIllustration() {
  return (
    <svg
      viewBox="0 0 520 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="mx-auto h-auto w-full max-w-[480px]"
      role="img"
      aria-label="Auvault secure cloud document storage illustration"
    >
      {/* Subtle Light Teal Background Accent */}
      <circle cx="275" cy="195" r="155" fill="#CCFBF1" fillOpacity="0.55" />
      <circle cx="155" cy="260" r="65" fill="#CCFBF1" fillOpacity="0.4" />

      {/* Back Document Card */}
      <rect
        x="95"
        y="95"
        width="165"
        height="205"
        rx="14"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="2"
      />
      <rect x="118" y="124" width="60" height="8" rx="4" fill="#14B8A6" fillOpacity="0.35" />
      <rect x="118" y="146" width="118" height="8" rx="4" fill="#E2E8F0" />
      <rect x="118" y="164" width="98" height="8" rx="4" fill="#E2E8F0" />
      <rect x="118" y="182" width="110" height="8" rx="4" fill="#E2E8F0" />

      {/* Main Cloud Container */}
      <path
        d="M175 245H368C401.137 245 428 218.137 428 185C428 154.05 404.568 128.579 374.479 125.351C363.268 85.461 326.647 56 283 56C231.085 56 189 98.0852 189 150C189 152.263 189.08 154.508 189.237 156.73C155.129 162.874 129 192.735 129 228.5C129 237.613 136.387 245 145.5 245H175Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2"
      />

      {/* Foreground Protected Document */}
      <rect
        x="212"
        y="128"
        width="156"
        height="196"
        rx="14"
        fill="#FFFFFF"
        stroke="#0F766E"
        strokeWidth="2"
      />
      <rect x="234" y="156" width="44" height="10" rx="5" fill="#CCFBF1" />
      <rect x="234" y="180" width="112" height="8" rx="4" fill="#0F172A" fillOpacity="0.12" />
      <rect x="234" y="198" width="96" height="8" rx="4" fill="#0F172A" fillOpacity="0.12" />
      <rect x="234" y="216" width="104" height="8" rx="4" fill="#0F172A" fillOpacity="0.12" />

      {/* Verified Access Bar Inside Document */}
      <rect x="234" y="246" width="112" height="44" rx="10" fill="#F8FAFC" stroke="#E2E8F0" />
      <circle cx="254" cy="268" r="10" fill="#CCFBF1" />
      <path
        d="M250 268L253 271L259 265"
        stroke="#0F766E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="272" y="261" width="60" height="6" rx="3" fill="#0F766E" fillOpacity="0.7" />
      <rect x="272" y="272" width="42" height="5" rx="2.5" fill="#64748B" fillOpacity="0.5" />

      {/* Security Shield Badge */}
      <g transform="translate(334, 210)">
        <path
          d="M44 8L12 21V45C12 66.5 25.6 86.2 44 92C62.4 86.2 76 66.5 76 45V21L44 8Z"
          fill="#0F766E"
        />
        <path
          d="M44 16L20 26V44.5C20 61.6 30.2 77.3 44 82.6C57.8 77.3 68 61.6 68 44.5V26L44 16Z"
          fill="#14B8A6"
          fillOpacity="0.25"
        />
        <path
          d="M35 48L41 54L54 41"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating Share Pill */}
      <rect
        x="76"
        y="272"
        width="124"
        height="46"
        rx="12"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="2"
      />
      <circle cx="102" cy="295" r="11" fill="#CCFBF1" />
      <path
        d="M98 295H106M102 291V299"
        stroke="#0F766E"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="121" y="287" width="62" height="6" rx="3" fill="#0F172A" fillOpacity="0.65" />
      <rect x="121" y="298" width="44" height="5" rx="2.5" fill="#64748B" fillOpacity="0.55" />
    </svg>
  );
}

export function LandingPage() {
  const { user } = useAuth();

  const features = [
    {
      icon: Lock,
      title: 'Private by Default',
      description:
        'Every uploaded file stays completely private with randomized storage keys and SHA-256 checksums until you choose to share it.',
    },
    {
      icon: UserCheck,
      title: 'View & Download Control',
      description:
        'Grant View-only previews or full Download permissions to specific registered users, enforced strictly on the server.',
    },
    {
      icon: ShieldCheck,
      title: 'Instant Revocation',
      description:
        'Revoke a recipient’s access at any moment. Subsequent view or download attempts are blocked immediately.',
    },
    {
      icon: Activity,
      title: 'Tamper-Evident Activity',
      description:
        'Track every upload, view, download, share, and revocation in an append-only, hash-chained audit trail.',
    },
  ];

  return (
    <div className="min-h-screen bg-surface text-ink-primary">
      {/* Header */}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <AuvaultLogo />
          </Link>

          <nav className="flex items-center gap-3 sm:gap-5">
            <a
              href="#features"
              className="hidden text-sm font-medium text-ink-secondary transition-colors hover:text-brand-primary sm:inline-block"
            >
              Features
            </a>
            <a
              href="#security"
              className="hidden text-sm font-medium text-ink-secondary transition-colors hover:text-brand-primary sm:inline-block"
            >
              Security
            </a>

            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-primary transition-colors hover:bg-canvas"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Two-Column Hero Section */}
      <section className="relative overflow-hidden bg-surface py-16 sm:py-24">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-light/40 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
          {/* Left Column */}
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-secondary/30 bg-brand-light/60 px-3.5 py-1 text-xs font-medium text-brand-primary">
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>Private Cloud Document Storage</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-5xl sm:leading-[1.12]">
              Your Documents. Securely Stored.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              Store, manage, and share your important documents with confidence. A simple and
              secure space for everything that matters.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center rounded-lg border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:bg-canvas"
              >
                Login
              </Link>
            </div>
          </div>

          {/* Right Column */}
          <div className="flex justify-center lg:justify-end">
            <CloudStorageIllustration />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="border-t border-line bg-canvas py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              Designed for clarity and control
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Keep confidential files organized in one workspace with practical permissions and clear
              activity visibility.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-line bg-surface p-6 transition-colors hover:border-brand-secondary/60"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-ink-primary">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security Summary Strip */}
      <section id="security" className="border-t border-line bg-surface py-14">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h3 className="text-lg font-semibold text-ink-primary">
              Server-enforced protection on every request
            </h3>
            <p className="mt-1 text-sm text-ink-secondary">
              File signature verification, HTTP-only sessions, CSRF tokens, and live database
              permission checks protect your workspace end to end.
            </p>
          </div>
          <Link
            to={user ? '/dashboard' : '/register'}
            className="shrink-0 rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
          >
            {user ? 'Go to Dashboard' : 'Create Free Account'}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-canvas py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-ink-secondary sm:flex-row sm:px-6">
          <AuvaultLogo size="sm" />
          <span>© {new Date().getFullYear()} Auvault. Private document storage & sharing.</span>
        </div>
      </footer>
    </div>
  );
}
