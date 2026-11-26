import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from 'lucide-react';
import { FieldInfo } from './FieldInfo';

const pad = (value) => String(value).padStart(2, '0');

const parseTime = (value) => {
  if (!/^\d{2}:\d{2}$/.test(value || '')) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
};

const to24h = (hour12, minutes, period) => {
  let hours = hour12 % 12;
  if (period === 'PM') hours += 12;
  return `${pad(hours)}:${pad(minutes)}`;
};

const toParts = (value) => {
  const parsed = parseTime(value);
  if (!parsed) return { hour12: 12, minutes: 0, period: 'AM' };
  const period = parsed.hours >= 12 ? 'PM' : 'AM';
  const hour12 = parsed.hours % 12 || 12;
  return { hour12, minutes: parsed.minutes, period };
};

const formatDisplayTime = (value) => {
  const parts = parseTime(value);
  if (!parts) return '';
  const period = parts.hours >= 12 ? 'PM' : 'AM';
  const hour12 = parts.hours % 12 || 12;
  return `${pad(hour12)}:${pad(parts.minutes)} ${period}`;
};

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);

export const TimePicker = ({
  value = '',
  onChange,
  placeholder = 'Select time',
  label,
  required,
  error,
  helperText,
  info,
  disabled,
  className = '',
  id,
  name
}) => {
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const popupRef = useRef(null);
  const openRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [popupStyle, setPopupStyle] = useState(null);
  const parts = useMemo(() => toParts(value), [value]);
  openRef.current = open;

  useEffect(() => {
    if (!open) return undefined;
    const placePopup = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(280, window.innerWidth - 16);
      const height = popupRef.current?.offsetHeight || 280;
      const margin = 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < height + margin && rect.top > spaceBelow;
      const left = Math.min(Math.max(margin, rect.left), Math.max(margin, window.innerWidth - width - margin));
      const top = openUpward
        ? Math.max(margin, rect.top - height - margin)
        : Math.min(rect.bottom + margin, Math.max(margin, window.innerHeight - height - margin));
      setPopupStyle({ top, left, width });
    };
    placePopup();
    const frame = window.requestAnimationFrame(placePopup);
    window.addEventListener('resize', placePopup);
    window.addEventListener('scroll', placePopup, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', placePopup);
      window.removeEventListener('scroll', placePopup, true);
    };
  }, [open, value]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      const target = event.target;
      if (rootRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || !openRef.current) return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const emitChange = (nextValue) => {
    onChange?.({ target: { name, value: nextValue } });
  };

  const selectPart = (next) => {
    const merged = { ...parts, ...next };
    emitChange(to24h(merged.hour12, merged.minutes, merged.period));
  };

  const columnClass = 'max-h-48 flex-1 overflow-y-auto overscroll-contain py-1';
  const optionClass = (selected) =>
    `mx-1 flex h-8 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
      selected
        ? 'bg-orvelle-primary text-white shadow-md shadow-orvelle-primary/20'
        : 'text-slate-700 hover:bg-orvelle-champagne/20'
    }`;

  return (
    <div ref={rootRef} className="relative w-full">
      {label && (
        <div className="mb-1.5 flex min-h-8 items-start justify-between gap-2">
          <label htmlFor={id} className="min-w-0 flex-1 text-xs font-semibold uppercase leading-4 tracking-wider text-orvelle-primary">
            {label} {required && <span className="text-orvelle-error">*</span>}
          </label>
          {info && <FieldInfo text={info} label={label} />}
        </div>
      )}
      <input type="hidden" name={name} value={value || ''} readOnly required={required} />
      <button
        ref={inputRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ? `${label}: ${formatDisplayTime(value) || placeholder}` : undefined}
        aria-required={required || undefined}
        onClick={() => setOpen((current) => !current)}
        className={`group flex w-full items-center gap-3 rounded-lg border bg-white px-3.5 py-2.5 text-left text-sm transition-all focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
          open
            ? 'border-orvelle-champagne ring-2 ring-orvelle-champagne/30'
            : error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
              : 'border-slate-300 hover:border-orvelle-champagne/70'
        } ${className}`}
      >
        <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-md ${open ? 'bg-orvelle-champagne/20 text-orvelle-primary' : 'bg-slate-100 text-slate-500 group-hover:bg-orvelle-champagne/10 group-hover:text-orvelle-primary'}`}>
          <Clock className="h-4 w-4" />
        </span>
        <span className={value ? 'font-medium text-orvelle-text' : 'text-orvelle-muted'}>
          {formatDisplayTime(value) || placeholder}
        </span>
      </button>

      {open && createPortal(
        <div
          ref={popupRef}
          role="dialog"
          aria-label="Choose time"
          style={popupStyle || { top: 0, left: 0, width: 280, visibility: 'hidden' }}
          className="fixed z-[80] origin-top rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_55px_rgba(48,35,29,0.18)] animate-toast-enter"
        >
          <div className="mb-2 rounded-xl bg-orvelle-primary px-3 py-2 text-center text-sm font-bold text-white">
            {formatDisplayTime(value) || 'Select time'}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-100 bg-slate-50/80 p-1">
            <div className="px-1 pt-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Hour</div>
            <div className="px-1 pt-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Min</div>
            <div className="px-1 pt-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Period</div>
            <div className={columnClass}>
              {HOURS.map((hour) => (
                <button
                  key={hour}
                  type="button"
                  className={optionClass(parts.hour12 === hour)}
                  onClick={() => selectPart({ hour12: hour })}
                >
                  {pad(hour)}
                </button>
              ))}
            </div>
            <div className={columnClass}>
              {MINUTES.map((minute) => (
                <button
                  key={minute}
                  type="button"
                  className={optionClass(parts.minutes === minute)}
                  onClick={() => selectPart({ minutes: minute })}
                >
                  {pad(minute)}
                </button>
              ))}
            </div>
            <div className={columnClass}>
              {['AM', 'PM'].map((period) => (
                <button
                  key={period}
                  type="button"
                  className={optionClass(parts.period === period)}
                  onClick={() => selectPart({ period })}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex gap-2">
            {value && (
              <button
                type="button"
                onClick={() => emitChange('')}
                className="flex-1 rounded-lg py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-50 hover:text-rose-600"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg bg-orvelle-primary py-1.5 text-xs font-bold text-white hover:bg-orvelle-primary/90"
            >
              Done
            </button>
          </div>
        </div>,
        document.body
      )}
      {error && <p className="mt-1.5 text-xs text-rose-500">{error}</p>}
      {!error && helperText && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
};
