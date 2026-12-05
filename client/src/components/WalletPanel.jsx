import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../api';

const QUICK_AMOUNTS = [100, 200, 500, 1000];
const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM'];

export default function WalletPanel({ currentUser, onUserUpdated, onRequireAuth }) {
  const [balance, setBalance] = useState(currentUser?.walletBalanceInr || 0);
  const [totalSaved, setTotalSaved] = useState(currentUser?.totalSavedInr || 0);
  const [transactions, setTransactions] = useState([]);
  const [amount, setAmount] = useState('200');
  const [upiApp, setUpiApp] = useState('GPay');
  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadWallet = async () => {
    if (!currentUser) return;
    try {
      const res = await apiRequest('/api/wallet');
      setBalance(res.balance ?? 0);
      setTotalSaved(res.totalSavedInr ?? 0);
      setTransactions(res.transactions || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadWallet();
  }, [currentUser?.id, currentUser?.walletBalanceInr]);

  const handleTopup = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setError('');
    setMsg('');
    const num = Number(amount);
    if (Number.isNaN(num) || num < 10 || num > 10000) {
      setError('Enter an amount between ₹10 and ₹10,000.');
      return;
    }
    if (upiId.trim() && !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@okaxis) or leave blank to use selected UPI app.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/api/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({
          amount: num,
          upiApp,
          upiId: upiId.trim(),
        }),
      });
      setBalance(res.balance);
      setTransactions(res.transactions || []);
      if (res.user) onUserUpdated(res.user);
      setMsg(`Added ₹${num} to your On the Goo Wallet (Ref: ${res.txnRef})`);
      setUpiId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
        <Wallet className="w-10 h-10 text-[#0F295C] mx-auto" />
        <h3 className="text-sm font-extrabold text-[#0F295C]">
          Sign In to Access Your On the Goo Wallet
        </h3>
        <p className="text-xs text-slate-500">
          Add money via GPay, PhonePe, Paytm or UPI ID and pay for Telangana shared rides in 1 tap.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="rounded-xl bg-[#0F295C] px-5 py-2.5 text-xs font-bold text-white"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Wallet Balance Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F295C] via-[#1E3A8A] to-[#2563EB] p-4 text-white shadow-md">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
            <Wallet className="w-4 h-4" />
            On the Goo Wallet
          </span>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-white">
            1-Tap Ride Pay
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-3xl font-extrabold">₹{balance}</span>
          <div className="text-right">
            <div className="text-[10px] text-sky-200 flex items-center gap-1 justify-end">
              <Sparkles className="w-3 h-3" />
              Ride Savings (15%+)
            </div>
            <div className="text-sm font-extrabold text-amber-300">₹{totalSaved}</div>
          </div>
        </div>
      </div>

      {/* Add Money via UPI */}
      <form
        onSubmit={handleTopup}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0F295C]">
            Add Money via UPI
          </h3>
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Fee
          </span>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            {msg}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-4 gap-1.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setAmount(String(amt))}
              className={`rounded-xl border py-2 text-xs font-bold transition ${
                Number(amount) === amt
                  ? 'border-[#0F295C] bg-[#0F295C] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
              }`}
            >
              +₹{amt}
            </button>
          ))}
        </div>

        <input
          type="number"
          min="10"
          max="10000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Enter custom amount (₹10 - ₹10,000)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
        />

        <div className="grid grid-cols-4 gap-1.5">
          {UPI_APPS.map((app) => (
            <button
              key={app}
              type="button"
              onClick={() => setUpiApp(app)}
              className={`rounded-xl border py-1.5 text-[11px] font-bold transition ${
                upiApp === app
                  ? 'border-[#2563EB] bg-blue-50 text-[#0F295C]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {app}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="Optional UPI ID (e.g. name@okaxis)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
        />

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0F295C] py-2.5 text-xs font-extrabold text-white hover:bg-[#1E3A8A] transition disabled:opacity-60"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{loading ? 'Processing...' : `Add ₹${amount || 0} via ${upiApp}`}</span>
        </button>
      </form>

      {/* Transaction History */}
      <div>
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
          Wallet Transactions ({transactions.length})
        </h3>
        {transactions.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
            No wallet transactions yet. Add money above or pay for rides via UPI.
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((t) => {
              const isCredit = t.type === 'credit';
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-[#0F295C]'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{t.description}</div>
                      <div className="text-[10px] font-mono text-slate-400">Ref: {t.txnRef}</div>
                    </div>
                  </div>
                  <span
                    className={`font-extrabold ${
                      isCredit ? 'text-emerald-700' : 'text-[#0F295C]'
                    }`}
                  >
                    {isCredit ? '+' : '-'}₹{t.amount}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
