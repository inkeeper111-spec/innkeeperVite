import React, { useId, useState } from 'react';
import { DatePicker } from './DatePicker';
import { MonthPicker } from './MonthPicker';
import { TimePicker } from './TimePicker';
import { FieldInfo } from './FieldInfo';

const splitDateTimeLocal = (value = '') => {
  if (!value) return { date: '', time: '' };
  const [date = '', timeWithSeconds = ''] = String(value).split('T');
  const time = timeWithSeconds.slice(0, 5);
  return { date, time };
};

const joinDateTimeLocal = (date, time) => {
  if (!date) return '';
  return `${date}T${time || '00:00'}`;
};

const DateTimeField = ({
  label,
  error,
  helperText,
  info,
  className = '',
  id,
  required,
  value = '',
  onChange,
  name,
  disabled,
  min,
  max
}) => {
  const [pendingTime, setPendingTime] = useState('');
  const { date, time } = splitDateTimeLocal(value);
  const shownTime = time || pendingTime;
  const minDate = min ? splitDateTimeLocal(min).date : undefined;
  const maxDate = max ? splitDateTimeLocal(max).date : undefined;

  const emit = (nextDate, nextTime) => {
    if (!nextDate) {
      setPendingTime(nextTime || '');
      if (value) onChange?.({ target: { name, value: '', type: 'datetime-local' } });
      return;
    }
    setPendingTime('');
    onChange?.({
      target: {
        name,
        value: joinDateTimeLocal(nextDate, nextTime),
        type: 'datetime-local'
      }
    });
  };

  return (
    <div className="w-full min-w-0">
      {label && (
        <div className="mb-1.5 flex min-h-8 items-start justify-between gap-2">
          <label htmlFor={id} className="min-w-0 flex-1 text-xs font-semibold uppercase leading-4 tracking-wider text-orvelle-primary">
            {label} {required && <span className="text-orvelle-error">*</span>}
          </label>
          {info && <FieldInfo text={info} label={label} />}
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <DatePicker
          id={id}
          name={name ? `${name}-date` : undefined}
          value={date}
          min={minDate}
          max={maxDate}
          required={required}
          disabled={disabled}
          placeholder="Select date"
          onChange={(event) => emit(event.target.value, shownTime)}
          className={className}
        />
        <TimePicker
          id={`${id}-time`}
          name={name ? `${name}-time` : undefined}
          value={shownTime}
          required={required && Boolean(date)}
          disabled={disabled}
          placeholder="Select time"
          onChange={(event) => emit(date, event.target.value)}
          className={className}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-rose-500">{error}</p>}
      {helperText && !error && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
};

export const Input = ({
  label,
  error,
  helperText,
  info,
  className = '',
  id,
  required,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || props.name || generatedId;

  if (props.type === 'date') {
    return (
      <DatePicker
        {...props}
        id={inputId}
        label={label}
        required={required}
        error={error}
        helperText={helperText}
        info={info}
        className={className}
      />
    );
  }

  if (props.type === 'month') {
    return (
      <MonthPicker
        {...props}
        id={inputId}
        label={label}
        required={required}
        error={error}
        helperText={helperText}
        info={info}
        className={className}
      />
    );
  }

  if (props.type === 'time') {
    return (
      <TimePicker
        {...props}
        id={inputId}
        label={label}
        required={required}
        error={error}
        helperText={helperText}
        info={info}
        className={className}
      />
    );
  }

  if (props.type === 'datetime-local') {
    const { value = '', onChange, name, disabled, min, max } = props;
    return (
      <DateTimeField
        id={inputId}
        name={name}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        label={label}
        error={error}
        helperText={helperText}
        info={info}
        className={className}
      />
    );
  }

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1.5 flex min-h-8 items-start justify-between gap-2">
          <label htmlFor={inputId} className="min-w-0 flex-1 text-xs font-semibold leading-4 text-orvelle-primary uppercase tracking-wider">
            {label} {required && <span className="text-orvelle-error">*</span>}
          </label>
          {info && <FieldInfo text={info} label={label} />}
        </div>
      )}
      <input
        id={inputId}
        required={required}
        className={`w-full px-3.5 py-2.5 bg-white border rounded-lg text-sm text-orvelle-text placeholder:text-orvelle-muted focus:outline-none focus:ring-2 focus:ring-orvelle-champagne/30 focus:border-orvelle-champagne transition-all ${
          error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-300'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-rose-500">{error}</p>}
      {helperText && !error && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
};
