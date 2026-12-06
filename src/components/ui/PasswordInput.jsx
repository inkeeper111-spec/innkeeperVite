import React, { useId, useMemo, useState } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { FieldInfo } from './FieldInfo';

const strengthFor = (value = '') => {
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (score <= 1) return { score, label: 'Weak', color: 'bg-rose-400', text: 'text-rose-600' };
  if (score <= 3) return { score, label: 'Fair', color: 'bg-amber-400', text: 'text-amber-700' };
  return { score, label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-700' };
};

export const PasswordInput = ({
  label,
  value = '',
  onChange,
  required,
  placeholder = 'Enter password',
  error,
  helperText,
  info,
  className = '',
  id,
  name,
  autoComplete = 'new-password',
  showStrength = false,
  disabled,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || name || generatedId;
  const [visible, setVisible] = useState(false);
  const strength = useMemo(() => strengthFor(value), [value]);

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1.5 flex min-h-8 items-start justify-between gap-2">
          <label
            htmlFor={inputId}
            className="min-w-0 flex-1 text-xs font-semibold uppercase leading-4 tracking-wider text-orvelle-primary"
          >
            {label} {required && <span className="text-orvelle-error">*</span>}
          </label>
          {info && <FieldInfo text={info} label={label} />}
        </div>
      )}

      <div className="group relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-3.5">
          <LockKeyhole
            className="h-4 w-4 text-[#9b8a78] transition-colors group-focus-within:text-[#7a5a3a]"
            aria-hidden
          />
        </span>
        <input
          id={inputId}
          name={name}
          type={visible ? 'text' : 'password'}
          required={required}
          disabled={disabled}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={`w-full rounded-xl border bg-white py-2.5 pl-11 pr-12 text-sm text-orvelle-text placeholder:text-orvelle-muted transition-all focus:border-[#c4a484] focus:outline-none focus:ring-2 focus:ring-[#c4a484]/30 ${
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-[#e4d7c7]'
          } ${className}`}
          {...props}
        />
        <span className="absolute inset-y-0 right-0 z-10 flex items-center pr-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setVisible((current) => !current)}
            className="password-toggle inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9b8a78] transition-all hover:bg-[#f4ebe1] hover:text-[#4b2818] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c4a484]/50 active:scale-95 disabled:opacity-50"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            title={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </div>

      {showStrength && value && (
        <div className="mt-2 space-y-1.5">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((step) => (
              <span
                key={step}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  strength.score >= step ? strength.color : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <p className={`text-[11px] font-semibold ${strength.text}`}>
            Strength: {strength.label}
          </p>
        </div>
      )}

      {error && <p className="mt-1.5 text-xs text-rose-500">{error}</p>}
      {helperText && !error && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
};
