import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="mx-auto mt-10 w-full max-w-md px-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-6 text-center">
          <div className="text-4xl" aria-hidden>🎟️</div>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [error, setError] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError([]);
    try {
      await action();
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? (err.details.length ? err.details : [err.message]) : ['Something went wrong']);
    } finally {
      setBusy(false);
    }
  };
  return { onSubmit, error, busy };
}

const ErrorList = ({ messages }: { messages: string[] }) =>
  messages.length ? (
    <ul role="alert" className="list-disc rounded-lg bg-rose-50 py-2 pl-7 pr-3 text-sm text-rose-700">
      {messages.map((m) => <li key={m}>{m}</li>)}
    </ul>
  ) : null;

export function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { onSubmit, error, busy } = useSubmit(() => login(email, password));

  if (user) return <Navigate to="/" replace />;

  return (
    <AuthShell title="Welcome back" subtitle="Log in to book your next event">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">Password</label>
          <input id="password" type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <ErrorList messages={error} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        New here? <Link to="/register" className="font-semibold text-indigo-600 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { onSubmit, error, busy } = useSubmit(() => register(name, email, password));

  if (user) return <Navigate to="/" replace />;

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium text-slate-700">Full name</label>
          <input id="name" required autoComplete="name" className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">Password</label>
          <input id="password" type="password" required minLength={8} autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
        </div>
        <ErrorList messages={error} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already registered? <Link to="/login" className="font-semibold text-indigo-600 hover:underline">Log in</Link>
      </p>
    </AuthShell>
  );
}
