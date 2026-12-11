import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Database,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Dialog } from '@/components/ui/Primitives';
import { identraApi, IdentraApiError } from '@/lib/apiClient';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

export function AuthTenantBar() {
  const dataSourceMode = useDemoStore((s) => s.dataSourceMode);
  const isHydrating = useDemoStore((s) => s.isHydrating);
  const dbTenantName = useDemoStore((s) => s.dbTenantName);
  const authUser = useDemoStore((s) => s.authUser);
  const hydrateFromDatabase = useDemoStore((s) => s.hydrateFromDatabase);

  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('admin@identra-corp.io');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await identraApi.login(email.trim(), password);
      await hydrateFromDatabase();
      setLoginOpen(false);
      setPassword('');
    } catch (err) {
      setError(err instanceof IdentraApiError ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await identraApi.logout();
    } catch {
      // ignore
    }
    await hydrateFromDatabase();
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        {/* Live PostgreSQL / Local Fallback Status Pill */}
        <button
          type="button"
          onClick={() => void hydrateFromDatabase()}
          title={
            dataSourceMode === 'database'
              ? `Connected to PostgreSQL (${dbTenantName}). Click to refresh live data.`
              : 'DATABASE_URL not configured — running local in-memory POC mode. Configure Supabase DATABASE_URL on Vercel to enable live persistence.'
          }
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-semibold transition-colors',
            dataSourceMode === 'database'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
          )}
        >
          <Database className="h-3 w-3" />
          <span className="hidden md:inline">
            {dataSourceMode === 'database' ? 'Postgres Live' : 'Local POC'}
          </span>
          {isHydrating && <RefreshCw className="h-3 w-3 animate-spin" />}
        </button>

        {/* Auth Session Control */}
        {authUser ? (
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0EA5E9] font-mono text-[10px] font-bold text-white uppercase">
              {authUser.displayName.slice(0, 2)}
            </span>
            <div className="hidden text-left sm:block">
              <div className="text-[11px] font-semibold leading-tight text-[#0F172A]">
                {authUser.displayName}
              </div>
              <div className="font-mono text-[9px] leading-tight text-[#0284C7] uppercase">
                {authUser.role}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign out"
              className="ml-1 cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLoginOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <LogIn className="h-3.5 w-3.5 text-[#0EA5E9]" />
            <span className="hidden sm:inline">Admin Sign In</span>
          </button>
        )}
      </div>

      {/* Admin Sign-In Dialog */}
      <Dialog.Root open={loginOpen} onOpenChange={setLoginOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>RBAC Session Authentication</span>
                </div>
                <Dialog.Title className="mt-1 font-display text-lg font-extrabold text-[#0F172A]">
                  Sign in to IDENTRA Console
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                  Authenticate with your PostgreSQL Admin account for live system onboarding &amp;
                  vault operations.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close sign in"
                  className="cursor-pointer rounded-lg border border-slate-200 p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            {dataSourceMode !== 'database' && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                <strong>Database not configured yet:</strong> Set <code>DATABASE_URL</code>{' '}
                (Supabase Postgres) and run <code>pnpm db:push &amp;&amp; pnpm db:seed</code> to
                enable live Admin sessions.
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter seeded admin password"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                  <Lock className="h-3 w-3" />
                  <span>HttpOnly Secure Cookie</span>
                </span>
                <button
                  type="submit"
                  disabled={busy || dataSourceMode !== 'database'}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{busy ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
