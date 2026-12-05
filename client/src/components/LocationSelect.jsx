import { useMemo } from 'react';

export default function LocationSelect({
  value,
  locations,
  tripScope,
  prefix = '',
  placeholder = 'Select Location',
  onSelect,
  ariaLabel,
}) {
  const groupedByState = useMemo(() => {
    if (tripScope !== 'intercity') return null;
    const groups = {};
    for (const loc of locations || []) {
      const st = loc.state || 'Other';
      if (!groups[st]) groups[st] = [];
      groups[st].push(loc);
    }
    return groups;
  }, [locations, tripScope]);

  return (
    <select
      aria-label={ariaLabel}
      value={value?.name || ''}
      onChange={(e) => {
        const found = (locations || []).find((loc) => loc.name === e.target.value);
        if (found) onSelect(found);
      }}
      className="flex-1 bg-transparent text-xs font-semibold text-slate-900 outline-none min-w-0"
    >
      <option value="" className="bg-white text-slate-500">
        {placeholder}
      </option>

      {tripScope === 'intercity' && groupedByState
        ? Object.entries(groupedByState).map(([state, list]) => (
            <optgroup key={state} label={state} className="bg-white font-bold text-[#0F295C]">
              {list.map((loc) => (
                <option key={loc.name} value={loc.name} className="bg-white font-normal text-slate-900">
                  {prefix}
                  {loc.name} · {loc.kind}
                </option>
              ))}
            </optgroup>
          ))
        : (locations || []).map((loc) => (
            <option key={loc.name} value={loc.name} className="bg-white text-slate-900">
              {prefix}
              {loc.name} {loc.tag ? `(${loc.tag})` : ''}
            </option>
          ))}

      {value && !(locations || []).some((l) => l.name === value.name) && (
        <option value={value.name} className="bg-white text-slate-900">
          {prefix}
          {value.name}
        </option>
      )}
    </select>
  );
}
