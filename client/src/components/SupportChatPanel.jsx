import { useEffect, useRef, useState } from 'react';
import { Headphones, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest } from '../api';

const QUICK_TOPICS = [
  'How does 15% less fare work?',
  'UPI payment help',
  'Telangana district routes',
  'Boarding PIN help',
  'SOS & safety shield',
];

export default function SupportChatPanel({ currentUser, onRequireAuth }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  const loadSupport = async () => {
    if (!currentUser) return;
    try {
      const res = await apiRequest('/api/support/messages');
      setMessages(res.messages || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadSupport();
  }, [currentUser?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (messageText) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const clean = messageText.trim();
    if (!clean) return;
    setSending(true);
    setError('');
    try {
      const res = await apiRequest('/api/support/messages', {
        method: 'POST',
        body: JSON.stringify({ text: clean }),
      });
      setMessages(res.messages || []);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F295C] to-[#1E3A8A] p-4 text-white shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <Headphones className="w-5 h-5 text-sky-200" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold">On the Goo 24x7 Care</h2>
              <p className="text-[11px] text-blue-100">
                Telangana Live Support · Instant UPI & Ride Help
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 border border-emerald-300/30">
            ● Online
          </span>
        </div>
      </div>

      {/* Quick Help Chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(topic)}
            className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#0F295C] hover:bg-blue-100 transition"
          >
            {topic}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Chat Thread */}
      <div className="flex-1 min-h-[240px] max-h-[380px] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
        {!currentUser ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <ShieldCheck className="w-8 h-8 text-[#2563EB] mb-2" />
            <p className="text-xs font-bold text-slate-700">
              Sign in to view your On the Goo support chat
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="mt-3 rounded-xl bg-[#0F295C] px-4 py-2 text-xs font-bold text-white"
            >
              Sign In
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-6">
            Ask a question below or tap a quick topic!
          </p>
        ) : (
          messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                  {!isUser && <Sparkles className="w-3 h-3 text-[#2563EB]" />}
                  {isUser ? 'You' : 'On the Goo Support'}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#0F295C] text-white font-medium'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Message Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(text);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask about UPI payment, Telangana route, or ride issue..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="rounded-xl bg-[#0F295C] px-4 py-2.5 text-white hover:bg-[#1E3A8A] transition disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
