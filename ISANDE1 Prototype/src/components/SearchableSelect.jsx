import { useEffect, useRef, useState } from "react";

export default function SearchableSelect({ id, label, options, value, onChange, placeholder, emptyMessage, describedBy, required = false, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value);
  const inputRef = useRef(null);
  useEffect(() => {
    inputRef.current?.setCustomValidity(required && !selected ? "Choose an account from the matching results." : "");
  }, [required, selected]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = options.filter((option) => terms.every((term) => `${option.label} ${option.description ?? ""} ${option.searchText ?? ""}`.toLowerCase().includes(term)));
  const listId = `${id}-options`;

  function choose(option) {
    if (disabled) return;
    onChange(option.value);
    setOpen(false);
    setQuery("");
  }

  return <div className="relative" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setQuery(""); }
  }}>
    <label htmlFor={id} className="block font-semibold">{label}</label>
    <div className="mt-1 flex min-h-11 rounded-card border border-gray-700 bg-panel">
      <input ref={inputRef} id={id} role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open} aria-required={required || undefined} disabled={disabled}
        aria-controls={listId} aria-describedby={describedBy}
        aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].value}` : undefined}
        value={open ? query : selected ? `${selected.label}${selected.description ? ` (${selected.description})` : ""}` : ""} placeholder={placeholder}
        onFocus={() => { setOpen(true); setQuery(""); setActive(0); }}
        onClick={() => { if (!open) { setOpen(true); setQuery(""); setActive(0); } }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); if (value) onChange(""); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.preventDefault(); setOpen(false); setQuery(""); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); setOpen(true);
            const next = Math.max(0, Math.min(matches.length - 1, open ? active + (event.key === "ArrowDown" ? 1 : -1) : 0));
            setActive(next);
            requestAnimationFrame(() => document.getElementById(`${listId}-${matches[next]?.value}`)?.scrollIntoView({ block: "nearest" }));
          }
          if (event.key === "Enter" && open) { event.preventDefault(); if (matches[active]) choose(matches[active]); }
        }} className="min-w-0 w-full bg-transparent rounded-card px-3 py-2 text-base" />
      <button type="button" disabled={disabled} aria-label={`Show ${label.toLowerCase()} dropdown`} aria-expanded={open}
        onClick={() => { setOpen(!open); setQuery(""); setActive(0); }} className="px-4 text-amber">▾</button>
    </div>
    {open && <ul id={listId} role="listbox" aria-label={label} className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-card border border-gray-600 bg-panel shadow-xl">
      {matches.map((option, index) => <li key={option.value} id={`${listId}-${option.value}`} role="option"
        aria-selected={option.value === value} onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(option)} onMouseEnter={() => setActive(index)}
        className={`cursor-pointer border-b border-gray-700 px-3 py-3 ${index === active ? "bg-gray-700" : ""}`}>
        <span className="block break-words">{option.label}</span>
        {option.description && <span className="block break-words text-sm text-gray-300">{option.description}</span>}
      </li>)}
      {!matches.length && <li className="px-3 py-3 text-gray-300" role="status">{emptyMessage}</li>}
    </ul>}
  </div>;
}
