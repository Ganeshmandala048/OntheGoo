import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';

const UPI_APPS = [
  { id: 'GPay', label: 'Google Pay', short: 'GPay', badge: 'Fastest' },
  { id: 'PhonePe', label: 'PhonePe', short: 'PhonePe', badge: 'Popular' },
  { id: 'Paytm', label: 'Paytm UPI', short: 'Paytm', badge: 'Instant' },
  { id: 'BHIM', label: 'BHIM / Other UPI', short: 'BHIM', badge: 'All Banks' },
];

export default function UpiPaymentModal({
  ride,
  walletBalance = 0,
  open,
  busy,
  onClose,
  onConfirmPayment,
  onOpenWalletTopup,
}) {
  const [selectedApp, setSelectedApp] = useState('GPay');
  const [mode, setMode] = useState('app'); // 'app' | 'wallet' | 'upi_id' | 'qr'
  const [upiId, setUpiId] = useState('');
  const [error, setError] = useState('');

  const upiDeepLink = useMemo(() => {
    if (!ride) return '#';
    const note = encodeURIComponent(`On the Goo: ${ride.pickupName} to ${ride.dropName}`);
    return `upi://pay?pa=onthegoo.rides@icici&pn=On%20the%20Goo&am=${ride.pricePerSeat}&cu=INR&tn=${note}`;
  }, [ride]);

  if (!open || !ride) return null;

  const canAffordWallet = walletBalance >= ride.pricePerSeat;

  const handlePay = (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'wallet' && !canAffordWallet) {
      setError(`Insufficient Wallet balance (₹${walletBalance}). Top up your Wallet or pay with UPI.`);
      return;
    }
    if (mode === 'upi_id') {
      if (!upiId.trim() || !upiId.includes('@')) {
        setError('Please enter a valid UPI ID (e.g. name@okaxis or 9845011223@ybl).');
        return;
      }
    }
    onConfirmPayment({
      paymentMethod:
        mode === 'wallet'
          ? 'wallet'
          : mode === 'upi_id'
          ? 'upi_id'
          : mode === 'qr'
          ? 'upi_qr'
          : 'upi_app',
      paymentApp:
        mode === 'wallet'
          ? 'On the Goo Wallet'
          : mode === 'upi_id'
          ? `UPI (${upiId.trim()})`
          : selectedApp,
      upiId: upiId.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0F295C]">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0F295C]">
              Pay via UPI / Wallet & Join
            </h2>
            <p className="text-[11px] text-slate-500">
              {ride.pickupName} → {ride.dropName} · {ride.host.name}
            </p>
          </div>
        </div>

        {/* Fare & 15% Discount Box */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#0F295C] to-[#1E3A8A] p-3.5 text-white">
          <div>
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-200">
              <Sparkles className="w-3 h-3" />
              On the Goo 15%+ Guaranteed Discount
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold">₹{ride.pricePerSeat}</span>
              <span className="text-xs text-blue-200 line-through">₹{ride.competitorFare}</span>
            </div>
          </div>
          <span className="rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-[#0F295C]">
            Save ₹{ride.savingsAmount}
          </span>
        </div>

        {/* Payment Method Tabs */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1">
          {[
            { id: 'app', label: 'UPI Apps' },
            { id: 'wallet', label: 'Wallet' },
            { id: 'upi_id', label: 'UPI ID' },
            { id: 'qr', label: 'QR' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                setError('');
              }}
              className={`rounded-xl py-2 text-[11px] font-bold transition ${
                mode === t.id
                  ? 'bg-[#0F295C] text-white shadow-xs'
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

        <form onSubmit={handlePay} className="mt-4 space-y-3.5">
          {mode === 'app' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {UPI_APPS.map((app) => {
                  const active = selectedApp === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedApp(app.id)}
                      className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/70 ring-1 ring-[#2563EB]'
                          : 'border-slate-200 bg-white hover:border-blue-300'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-xs font-extrabold text-[#0F295C]">
                          {app.label}
                        </span>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#2563EB]" />}
                      </div>
                      <span className="mt-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {app.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              <a
                href={upiDeepLink}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 py-2 text-xs font-bold text-[#2563EB] hover:bg-blue-100 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open {selectedApp} App on Phone (₹{ride.pricePerSeat})
              </a>
            </div>
          )}

          {mode === 'wallet' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold text-[#0F295C]">
                  <Wallet className="w-4 h-4 text-[#2563EB]" />
                  On the Goo Wallet Balance
                </span>
                <span className="text-base font-extrabold text-[#0F295C]">₹{walletBalance}</span>
              </div>
              {canAffordWallet ? (
                <p className="text-[11px] text-emerald-700 font-semibold">
                  ✓ Ready! ₹{ride.pricePerSeat} will be deducted from your wallet (remaining: ₹{walletBalance - ride.pricePerSeat}).
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-rose-600 font-medium">
                    Need ₹{ride.pricePerSeat - walletBalance} more in your wallet to pay via Wallet.
                  </p>
                  {onOpenWalletTopup && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWalletTopup();
                      }}
                      className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F295C] hover:border-[#2563EB]"
                    >
                      + Add Money to Wallet via UPI
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === 'upi_id' && (
            <div>
              <label className="text-xs font-bold text-slate-700">
                Enter your UPI ID / VPA
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. ganesh@okaxis or 9845011223@ybl"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Supports @okaxis, @okicici, @ybl, @ibl, @paytm & all bank UPI handles.
              </p>
            </div>
          )}

          {mode === 'qr' && (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-2xl border-2 border-[#0F295C] bg-white p-2 shadow-xs">
                <QrCode className="h-24 w-24 text-[#0F295C]" />
              </div>
              <p className="mt-2 text-xs font-bold text-[#0F295C]">
                UPI ID: onthegoo.rides@icici
              </p>
              <p className="text-[11px] text-slate-500">
                Scan with GPay, PhonePe, Paytm or BHIM to pay ₹{ride.pricePerSeat}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || (mode === 'wallet' && !canAffordWallet)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F295C] py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-900/20 hover:bg-[#1E3A8A] transition disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-sky-300" />
            <span>
              {busy
                ? 'Confirming Payment & Matching...'
                : `Pay ₹${ride.pricePerSeat} via ${
                    mode === 'wallet'
                      ? 'Wallet'
                      : mode === 'upi_id'
                      ? 'UPI ID'
                      : mode === 'qr'
                      ? 'UPI QR'
                      : selectedApp
                  } & Join`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
