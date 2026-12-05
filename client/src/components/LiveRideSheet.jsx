import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api';

export default function LiveRideSheet({
  booking,
  currentUser,
  onStatusUpdated,
  onClose,
  realtimeTick,
}) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sosTriggered, setSosTriggered] = useState(false);
  const [toast, setToast] = useState('');
  const chatEndRef = useRef(null);

  const loadMessages = async () => {
    if (!booking?.rideId) return;
    try {
      const res = await apiRequest(`/api/rides/${booking.rideId}/messages`);
      setMessages(res.messages || []);
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    loadMessages();
  }, [booking?.rideId, realtimeTick]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!booking) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await apiRequest(`/api/rides/${booking.rideId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setText('');
      loadMessages();
    } catch (err) {
      setToast(err.message);
    }
  };

  const updateStatus = async (status) => {
    setBusy(true);
    try {
      const res = await apiRequest(`/api/bookings/${booking.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      onStatusUpdated(status, res.user);
    } catch (err) {
      setToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleShareTrip = async () => {
    const shareText = `I'm sharing an On the Goo ride with ${booking.host.name} (${booking.vehicleModel} · ${booking.vehiclePlate}) from ${booking.pickupName} to ${booking.dropName}.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'On the Goo Live Ride', text: shareText });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(shareText);
    setToast('Live trip safety details copied to clipboard!');
    setTimeout(() => setToast(''), 3000);
  };

  const statusSteps = [
    { key: 'confirmed', label: 'Matched' },
    { key: 'picked_up', label: 'On the Way' },
    { key: 'completed', label: 'Arrived' },
  ];

  const activeIdx =
    booking.status === 'completed'
      ? 2
      : booking.status === 'picked_up'
      ? 1
      : 0;

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-[#0F295C]">
          {toast}
        </div>
      )}

      {/* Header & OTP */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-[#0F295C] to-[#1E3A8A] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-200">
              <Navigation className="w-3 h-3" />
              {booking.status === 'confirmed'
                ? 'CO-RIDER MATCHED'
                : booking.status === 'picked_up'
                ? 'LIVE SHARED RIDE'
                : booking.status === 'completed'
                ? 'RIDE COMPLETED'
                : 'CANCELLED'}
            </div>
            <h3 className="mt-1.5 text-base font-bold text-white">
              {booking.pickupName} → {booking.dropName}
            </h3>
            <p className="text-xs text-blue-100">
              {booking.vehicleModel} · <span className="font-mono font-semibold text-white">{booking.vehiclePlate}</span>
            </p>
          </div>

          <div className="rounded-xl border border-amber-300/40 bg-amber-400/20 px-3 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
              <KeyRound className="w-3 h-3" />
              Start PIN
            </div>
            <div className="font-mono text-lg font-extrabold tracking-widest text-amber-200">
              {booking.rideOtp}
            </div>
          </div>
        </div>

        {/* Step progress */}
        <div className="mt-4 flex items-center gap-2">
          {statusSteps.map((st, idx) => (
            <div key={st.key} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  idx <= activeIdx ? 'bg-sky-300' : 'bg-white/20'
                }`}
              />
              <div
                className={`mt-1 text-[10px] font-semibold ${
                  idx <= activeIdx ? 'text-sky-200' : 'text-blue-200/50'
                }`}
              >
                {st.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Host & Savings Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full font-bold text-white"
              style={{ backgroundColor: '#0F295C' }}
            >
              {booking.host.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-1 text-sm font-bold text-slate-900">
                {booking.host.name}
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
              </div>
              <div className="text-[11px] text-slate-500">
                ★ {booking.host.rating} · {booking.host.idBadge}
              </div>
            </div>
          </div>
          {booking.host.phone && (
            <a
              href={`tel:${booking.host.phone}`}
              className="rounded-xl bg-white border border-slate-200 p-2 text-[#0F295C] hover:bg-[#0F295C] hover:text-white transition"
              title="Call co-rider"
            >
              <Phone className="w-4 h-4" />
            </a>
          )}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 p-3">
          <div>
            <div className="text-[11px] font-bold text-[#2563EB] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Paid via {booking.paymentApp || 'UPI'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[#0F295C]">₹{booking.paidFare}</span>
              <span className="text-xs text-slate-400 line-through">₹{booking.competitorFare}</span>
            </div>
            {booking.upiTxnRef && (
              <div className="text-[10px] font-mono text-slate-500">
                Ref: {booking.upiTxnRef}
              </div>
            )}
          </div>
          <span className="rounded-xl bg-[#0F295C] px-2.5 py-1 text-xs font-extrabold text-white">
            Saved ₹{booking.savingsAmount}
          </span>
        </div>
      </div>

      {/* Action Controls */}
      {booking.status !== 'completed' && booking.status !== 'cancelled' && (
        <div className="flex flex-wrap gap-2">
          {booking.status === 'confirmed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => updateStatus('picked_up')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-[#0F295C] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#1E3A8A] transition"
            >
              <Navigation className="w-4 h-4" />
              Verify PIN & Start Ride
            </button>
          )}
          {booking.status === 'picked_up' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => updateStatus('completed')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              Complete Ride & Claim ₹{booking.savingsAmount} Savings
            </button>
          )}
          <button
            type="button"
            onClick={handleShareTrip}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-[#2563EB] transition"
          >
            <Share2 className="w-3.5 h-3.5 text-[#2563EB]" />
            Share Live
          </button>
          <button
            type="button"
            onClick={() => {
              setSosTriggered(true);
              setToast(`SOS Alert armed! Ready to notify ${currentUser?.sosContact || '+91 112'} with GPS.`);
            }}
            className={`flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition ${
              sosTriggered
                ? 'bg-rose-600 text-white'
                : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            SOS
          </button>
          {booking.status === 'confirmed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => updateStatus('cancelled')}
              className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-500 hover:text-rose-600 transition"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>
      )}

      {(booking.status === 'completed' || booking.status === 'cancelled') && (
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-2xl bg-[#0F295C] py-2.5 text-xs font-bold text-white hover:bg-[#1E3A8A] transition"
        >
          Back to Share Ride
        </button>
      )}

      {/* Co-Rider Live Chat */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F295C]">
            <MessageCircle className="w-3.5 h-3.5 text-[#2563EB]" />
            Co-Rider Live Chat
          </span>
          <span className="text-[10px] text-slate-400">End-to-end ride thread</span>
        </div>

        <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-4">
              Say hi to coordinate your pickup spot!
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === currentUser?.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] text-slate-400 mb-0.5">{m.senderName}</span>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-xs ${
                      mine
                        ? 'bg-[#0F295C] text-white font-medium'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSend} className="mt-2.5 flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Message your co-rider (e.g. At Metro Gate 2)..."
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#0F295C] px-3 py-2 text-white hover:bg-[#1E3A8A] transition"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
