import { ShieldCheck } from 'lucide-react';

export function TrustVaultLogo({ light = true }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 shadow-md shadow-blue-950/40">
        <ShieldCheck className="h-5 w-5 text-white" />
      </div>
      <div className="leading-tight">
        <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
          Trust<span className="text-blue-400">Vault</span>
        </span>
      </div>
    </div>
  );
}
