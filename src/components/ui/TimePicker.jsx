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
const MINUTE_MARKS = Array.from({ length: 12 }, (_, index) => index * 5);
const CLOCK_TICKS = Array.from({ length: 60 }, (_, index) => index);

const valueFromAngle = (degrees, mode) => {
  const turn = ((degrees % 360) + 360) % 360;
  if (mode === 'hour') return Math.round(turn / 30) % 12 || 12;
  return Math.round(turn / 6) % 60;
};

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
  const clockRef = useRef(null);
  const openRef = useRef(false);
  const draggingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [popupStyle, setPopupStyle] = useState(null);
  const [mode, setMode] = useState('hour');
  const activeValue = open ? draft : value;
  const parts = useMemo(() => toParts(activeValue), [activeValue]);
  openRef.current = open;

  useEffect(() => {
    if (!open) setDraft(value);
  }, [value, open]);

  useEffect(() => {
    if (!open) return undefined;
    setMode('hour');
    setDraft(value);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const placePopup = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const fieldVisible = rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth;
      if (!fieldVisible) {
        setOpen(false);
        return;
      }
      const width = Math.min(248, window.innerWidth - 16);
      const height = popupRef.current?.offsetHeight || 320;
      const margin = 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < height + margin && rect.top > spaceBelow;
      const left = Math.min(Math.max(margin, rect.left), Math.max(margin, window.innerWidth - width - margin));
      const top = openUpward
        ? Math.max(margin, rect.top - height - margin)
        : Math.min(rect.bottom + margin, Math.max(margin, window.innerHeight - height - margin));
      setPopupStyle({ top, left, width });
    };
    const closeWhenFieldScrollsAway = (event) => {
      if (popupRef.current?.contains(event.target)) return;
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) {
        setOpen(false);
        return;
      }
      const fieldVisible = rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth;
      if (!fieldVisible) setOpen(false);
      else placePopup();
    };
    placePopup();
    const frame = window.requestAnimationFrame(placePopup);
    window.addEventListener('resize', placePopup);
    window.addEventListener('scroll', closeWhenFieldScrollsAway, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', placePopup);
      window.removeEventListener('scroll', closeWhenFieldScrollsAway, true);
    };
  }, [open, value, mode]);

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
    setDraft(nextValue);
    onChange?.({ target: { name, value: nextValue } });
  };

  const selectPart = (next) => {
    const merged = { ...toParts(draft || value), ...next };
    emitChange(to24h(merged.hour12, merged.minutes, merged.period));
  };

  const angleFromPointer = (event) => {
    const rect = clockRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    return (Math.atan2(y, x) * 180) / Math.PI + 90;
  };

  const applyPointer = (event, nextMode = mode) => {
    const picked = valueFromAngle(angleFromPointer(event), nextMode);
    if (nextMode === 'hour') selectPart({ hour12: picked });
    else selectPart({ minutes: picked });
  };

  const onClockPointerDown = (event) => {
    if (event.button != null && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('button')) return;
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    applyPointer(event);
  };

  const onClockPointerMove = (event) => {
    if (!draggingRef.current) return;
    applyPointer(event);
  };

  const onClockPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (mode === 'hour') setMode('minute');
  };

  const handAngle = mode === 'hour' ? (parts.hour12 % 12) * 30 : parts.minutes * 6;
  const marks = mode === 'hour' ? HOURS : MINUTE_MARKS;
  const segmentClass = (active) =>
    `rounded-md px-1.5 py-0.5 text-sm font-bold leading-none transition-colors ${
      active ? 'bg-white text-orvelle-primary' : 'text-white/80 hover:bg-white/10 hover:text-white'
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
          style={popupStyle || { top: 0, left: 0, width: 248, visibility: 'hidden' }}
          className="fixed z-[80] origin-top rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_18px_55px_rgba(48,35,29,0.18)] animate-toast-enter"
        >
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-orvelle-primary px-2 py-1.5">
            <div className="flex items-center gap-1 text-white">
              <button type="button" className={segmentClass(mode === 'hour')} onClick={() => setMode('hour')}>
                {pad(parts.hour12)}
              </button>
              <span className="text-sm font-bold leading-none">:</span>
              <button type="button" className={segmentClass(mode === 'minute')} onClick={() => setMode('minute')}>
                {pad(parts.minutes)}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {['AM', 'PM'].map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => selectPart({ period })}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    parts.period === period ? 'bg-white text-orvelle-primary' : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={clockRef}
            className="relative mx-auto aspect-square w-full max-w-[168px] touch-none select-none rounded-full border border-slate-200 bg-slate-50"
            onPointerDown={onClockPointerDown}
            onPointerMove={onClockPointerMove}
            onPointerUp={onClockPointerUp}
            onPointerCancel={onClockPointerUp}
          >
            <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              {CLOCK_TICKS.map((tick) => {
                const angle = (tick / 60) * Math.PI * 2 - Math.PI / 2;
                const major = tick % 5 === 0;
                const inner = major ? 46 : 47.4;
                const outer = 49;
                return (
                  <line
                    key={tick}
                    x1={50 + inner * Math.cos(angle)}
                    y1={50 + inner * Math.sin(angle)}
                    x2={50 + outer * Math.cos(angle)}
                    y2={50 + outer * Math.sin(angle)}
                    stroke={major ? '#8a7564' : '#d6d3d1'}
                    strokeWidth={major ? 0.9 : 0.45}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 h-[28%] w-1 origin-bottom rounded-full bg-orvelle-primary"
              style={{ transform: `translate(-50%, -100%) rotate(${handAngle}deg)` }}
            />
            <span className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orvelle-primary" />
            {marks.map((mark) => {
              const slot = mode === 'hour' ? mark % 12 : mark / 5;
              const angle = (slot / 12) * Math.PI * 2 - Math.PI / 2;
              const selected = mode === 'hour' ? parts.hour12 === mark : parts.minutes === mark;
              return (
                <button
                  key={mark}
                  type="button"
                  style={{
                    left: `${50 + 36 * Math.cos(angle)}%`,
                    top: `${50 + 36 * Math.sin(angle)}%`
                  }}
                  className={`absolute z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
                    selected
                      ? 'bg-orvelle-primary text-white shadow-md shadow-orvelle-primary/25'
                      : 'text-slate-700 hover:bg-orvelle-champagne/30'
                  }`}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    event.preventDefault();
                    if (mode === 'hour') {
                      selectPart({ hour12: mark });
                      setMode('minute');
                    } else {
                      selectPart({ minutes: mark });
                    }
                  }}
                >
                  {pad(mark)}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-center text-[10px] text-slate-400">
            {mode === 'hour' ? 'Tap or drag the clock to set the hour' : 'Tap a mark or drag for the exact minute'}
          </p>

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
