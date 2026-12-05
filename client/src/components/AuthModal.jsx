import { useState } from 'react';
import { ShieldCheck, UserPlus, LogIn, X, Sparkles } from 'lucide-react';
import { apiRequest, setToken } from '../api';

export default function AuthModal({
  open,
  fullScreen = false,
  onClose,
  onAuthenticated,
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('prefer_not_to_say');
  const [sosContact, setSosContact] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open && !fullScreen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { phone, password }
          : { name, phone, password, gender, sosContact };
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      onAuthenticated(res.user);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const card = (
    <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
      {!fullScreen && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="flex items-center gap-3 mb-2">
        <img src="/icon.svg" alt="On the Goo" className="h-11 w-11 rounded-2xl shadow-sm" />
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0F295C]">
            Welcome to On the Goo
          </h2>
          <p className="text-xs text-slate-500">
            Telangana co-rider sharing · 15% less than Ola, Uber & Rapido
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-[11px] font-bold text-[#0F295C] border border-blue-100">
        <Sparkles className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
        <span>Sign in or create an account to book, offer rides & pay via UPI</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
        {[
          { id: 'login', label: 'Sign In' },
          { id: 'register', label: 'Create Account' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setMode(t.id);
              setError('');
            }}
            className={`rounded-xl py-2.5 text-xs font-bold transition ${
              mode === t.id
                ? 'bg-[#0F295C] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#0F295C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {mode === 'register' && (
          <div>
            <label className="text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ganesh Kumar"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-slate-700">Phone Number</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98450 11223"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">Password</label>
          <input
            type="password"
            required
            minLength={4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 4 characters"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>

        {mode === 'register' && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-slate-700">Co-Rider Profile</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Emergency SOS</label>
              <input
                type="tel"
                value={sosContact}
                onChange={(e) => setSosContact(e.target.value)}
                placeholder="+91 112"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F295C] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1E3A8A] disabled:opacity-60"
        >
          {mode === 'login' ? (
            <>
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
            </>
          )}
        </button>
      </form>

      {fullScreen && onClose && (
        <button
          type="button"
          onClick={onClose}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-slate-500 hover:text-[#0F295C] transition"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Browse available Telangana rides first
        </button>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4F7FB] via-white to-blue-50 p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm">
      {card}
    </div>
  );
}
