import { useEffect, useState } from 'react';
import { ShieldCheck, Sparkles, UserPlus, LogIn, X } from 'lucide-react';
import { apiRequest, setToken } from '../api';

export default function AuthModal({ open, onClose, onAuthenticated }) {
  const [mode, setMode] = useState('demo');
  const [demoUsers, setDemoUsers] = useState([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('prefer_not_to_say');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiRequest('/api/auth/demo-users')
      .then((res) => setDemoUsers(res.users || []))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleDemoLogin = async (userId) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      setToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { phone, password }
          : { name, phone, password, gender };
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0F295C]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F295C]">Join On the Goo</h2>
            <p className="text-xs text-slate-500">
              Verified co-rider community · Save 15% on every trip
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
          {[
            { id: 'demo', label: 'Instant Demo' },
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
              className={`rounded-xl py-2 text-xs font-semibold transition ${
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

        {mode === 'demo' ? (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs text-slate-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              Pick a verified profile to test ride sharing immediately:
            </p>
            {demoUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(u.id)}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#2563EB] hover:bg-blue-50/50"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full font-bold text-white shadow-sm"
                    style={{ backgroundColor: '#0F295C' }}
                  >
                    {u.name.charAt(0)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{u.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {u.idBadge} · ★ {u.rating}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-[#0F295C] px-3 py-1 text-xs font-semibold text-white">
                  Enter
                </span>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {mode === 'register' && (
              <div>
                <label className="text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Mehta"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700">Phone Number</label>
              <input
                type="text"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 4 characters"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="text-xs font-semibold text-slate-700">Co-Rider Comfort Profile</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                >
                  <option value="prefer_not_to_say">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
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
                  <span>Sign In</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Verify & Create Account</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
