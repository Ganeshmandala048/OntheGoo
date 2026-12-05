import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

function hashOffset(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) % 1000;
  }
  return ((h % 120) - 60) * 0.0007;
}

export default function LocationSelect({
  value,
  locations,
  tripScope,
  placeholder = 'Type location manually',
  onSelect,
  ariaLabel,
  fallbackCenter = [17.4126, 78.44],
}) {
  const [text, setText] = useState(value?.name || '');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    setText(value?.name || '');
  }, [value?.name]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = text.trim().toLowerCase();
    const list = locations || [];
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (loc) =>
          loc.name.toLowerCase().includes(q) ||
          (loc.state && loc.state.toLowerCase().includes(q)) ||
          (loc.tag && loc.tag.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [text, locations]);

  const commitManualText = (raw) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      onSelect(null);
      return;
    }
    const exact = (locations || []).find(
      (loc) => loc.name.toLowerCase() === cleaned.toLowerCase()
    );
    if (exact) {
      onSelect(exact);
      return;
    }
    const partial = (locations || []).find((loc) =>
      loc.name.toLowerCase().includes(cleaned.toLowerCase())
    );
    const baseLat = partial ? partial.lat : fallbackCenter[0];
    const baseLng = partial ? partial.lng : fallbackCenter[1];
    onSelect({
      name: cleaned,
      lat: Number((baseLat + hashOffset(cleaned)).toFixed(5)),
      lng: Number((baseLng + hashOffset(`${cleaned}_lng`)).toFixed(5)),
      custom: true,
    });
  };

  return (
    <div ref={wrapRef} className="relative flex-1 min-w-0">
      <div className="flex items-center gap-1">
        <input
          type="text"
          aria-label={ariaLabel}
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setText(val);
            setOpen(true);
            if (!val.trim()) {
              onSelect(null);
            }
          }}
          onBlur={() => {
            // Commit typed custom place if user didn't click a suggestion
            setTimeout(() => {
              if (text.trim() && text.trim() !== (value?.name || '')) {
                commitManualText(text);
              }
            }, 150);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitManualText(text);
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none"
        />
        {text && (
          <button
            type="button"
            onClick={() => {
              setText('');
              onSelect(null);
            }}
            aria-label="Clear location"
            className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-[600] mt-2 max-h-52 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {tripScope === 'intercity' ? 'Telangana Districts & Cities' : 'Suggested Telangana Hubs'}
          </div>
          {suggestions.map((loc) => (
            <button
              key={loc.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setText(loc.name);
                onSelect(loc);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-blue-50 transition"
            >
              <span className="font-semibold text-slate-900 truncate">{loc.name}</span>
              <span className="ml-2 shrink-0 text-[10px] font-medium text-[#2563EB]">
                {loc.state || loc.tag || loc.kind}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
