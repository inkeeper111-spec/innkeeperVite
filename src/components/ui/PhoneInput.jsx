import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js';

const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });

const countryName = (country) => displayNames.of(country) || country;

const countryOptions = getCountries()
  .map((country) => ({
    country,
    name: countryName(country),
    callingCode: getCountryCallingCode(country)
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const preferredCountries = ['IN', 'US', 'GB', 'CA', 'AU', 'DE', 'FR', 'JP'];
const PHONE_VALIDATION_MESSAGE = 'Digits only; the full number including country code must be 10 to 15 digits.';
const DEFAULT_PHONE_COUNTRY = 'IN';

const getNumberPlaceholder = (country) => ({
  US: '5555555555',
  CA: '5555555555',
  IN: '9876543210',
  GB: '7700900123',
  AU: '412345678'
}[country] || '1234567890');

const resolveCountry = (value) => {
  if (!value) return DEFAULT_PHONE_COUNTRY;
  const normalized = value.trim().toLowerCase();
  const byCode = countryOptions.find(({ country }) => country.toLowerCase() === normalized);
  if (byCode) return byCode.country;
  const byName = countryOptions.find(({ name }) => name.toLowerCase() === normalized);
  return byName?.country || DEFAULT_PHONE_COUNTRY;
};

const parsePhoneValue = (value, preferredCountry) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return { country: preferredCountry, nationalNumber: '' };

  const explicitInternational = String(value).trim().startsWith('+');
  if (!explicitInternational) {
    return { country: preferredCountry, nationalNumber: digits };
  }

  const candidates = countryOptions
    .filter(({ callingCode }) => digits.startsWith(callingCode))
    .sort((a, b) => b.callingCode.length - a.callingCode.length);
  const longestCode = candidates[0]?.callingCode;
  const matchingCountries = candidates.filter(({ callingCode }) => callingCode === longestCode);
  const match = matchingCountries.find(({ country }) => country === preferredCountry) || matchingCountries[0];
  if (!match) return { country: preferredCountry, nationalNumber: digits };

  return {
    country: match.country,
    nationalNumber: digits.slice(match.callingCode.length)
  };
};

export const formatPhoneNumber = (country, nationalNumber) =>
  nationalNumber ? `+${getCountryCallingCode(country)} - ${nationalNumber}` : '';

export const isValidPhoneNumber = (value) => {
  if (typeof value !== 'string' || !/^\+\d{1,3} - \d+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
};

export const PhoneInput = ({
  label,
  value = '',
  onChange,
  defaultCountry = DEFAULT_PHONE_COUNTRY,
  required = false,
  helperText,
  className = ''
}) => {
  const id = useId();
  const numberInputRef = useRef(null);
  const countryPickerRef = useRef(null);
  const searchInputRef = useRef(null);
  const [country, setCountry] = useState(() => resolveCountry(defaultCountry));
  const [isCountryPickerOpen, setIsCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [touched, setTouched] = useState(false);
  const normalizedDefault = useMemo(() => resolveCountry(defaultCountry), [defaultCountry]);
  const callingCode = getCountryCallingCode(country);
  const parsedValue = parsePhoneValue(value, country);
  const nationalNumber = parsedValue.nationalNumber.slice(0, 15 - callingCode.length);
  const hasValue = Boolean(value);
  const phoneIsValid = hasValue ? isValidPhoneNumber(value) : !required;
  const showValidationError = !phoneIsValid && (touched || hasValue);
  const filteredCountries = useMemo(() => {
    const query = countrySearch.trim().toLowerCase();
    const matches = countryOptions.filter(({ country: code, name, callingCode: dialCode }) =>
      !query
        ? preferredCountries.includes(code)
        : (query.length <= 2 && code.toLowerCase().includes(query))
          || name.toLowerCase().includes(query)
          || dialCode.includes(query.replace(/^\+/, ''))
    );
    return matches.slice(0, 8);
  }, [countrySearch]);

  useEffect(() => {
    setCountry(normalizedDefault);
  }, [normalizedDefault]);

  useEffect(() => {
    if (!value) return;
    const parsed = parsePhoneValue(value, country);
    setCountry(parsed.country);
    const normalized = formatPhoneNumber(parsed.country, parsed.nationalNumber);
    if (normalized !== value) onChange(normalized);
  }, [value]);

  useEffect(() => {
    numberInputRef.current?.setCustomValidity(
      phoneIsValid ? '' : PHONE_VALIDATION_MESSAGE
    );
  }, [phoneIsValid]);

  useEffect(() => {
    if (isCountryPickerOpen) searchInputRef.current?.focus();
  }, [isCountryPickerOpen]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!countryPickerRef.current?.contains(event.target)) setIsCountryPickerOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const handleCountryChange = (event) => {
    const nextCountry = event.target.value;
    const nextCode = getCountryCallingCode(nextCountry);
    setCountry(nextCountry);
    const nextValue = formatPhoneNumber(nextCountry, nationalNumber.slice(0, 15 - nextCode.length));
    numberInputRef.current?.setCustomValidity(
      nextValue && isValidPhoneNumber(nextValue)
        ? ''
        : required && !nextValue
          ? PHONE_VALIDATION_MESSAGE
          : ''
    );
    onChange(nextValue);
  };

  const handleNumberChange = (event) => {
    const nextNumber = event.target.value.replace(/\D/g, '').slice(0, 15 - callingCode.length);
    const nextValue = formatPhoneNumber(country, nextNumber);
    numberInputRef.current?.setCustomValidity(
      isValidPhoneNumber(nextValue) || (!required && !nextValue)
        ? ''
        : PHONE_VALIDATION_MESSAGE
    );
    onChange(nextValue);
  };

  return (
    <div className={`w-full min-w-0 ${className}`}>
      {label && (
        <div className="mb-1.5 flex min-h-8 items-start justify-between gap-2">
          <label htmlFor={`${id}-number`} className="min-w-0 flex-1 text-xs font-semibold uppercase leading-4 tracking-wider text-orvelle-primary">
            {label} {required && <span className="text-orvelle-error">*</span>}
          </label>
        </div>
      )}
      <div className="flex w-full items-stretch">
        <div className="relative shrink-0" ref={countryPickerRef}>
          <button
            type="button"
            aria-label={`${label || 'Phone'} country calling code`}
            aria-haspopup="listbox"
            aria-expanded={isCountryPickerOpen}
            onClick={() => {
              setCountrySearch('');
              setIsCountryPickerOpen((open) => !open);
            }}
            className="flex h-full items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-orvelle-text focus:outline-none focus:ring-2 focus:ring-orvelle-champagne/30 focus:border-orvelle-champagne"
          >
            {country} +{callingCode}
          </button>
          {isCountryPickerOpen && (
            <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search countries"
                placeholder="Search country or calling code"
                value={countrySearch}
                onChange={(event) => setCountrySearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setIsCountryPickerOpen(false);
                }}
                className="mb-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orvelle-champagne/30"
              />
              <div role="listbox" aria-label="Countries">
                {filteredCountries.map((option) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={country === option.country}
                    key={option.country}
                    onClick={() => {
                      handleCountryChange({ target: { value: option.country } });
                      setIsCountryPickerOpen(false);
                    }}
                    className="block w-full rounded px-2 py-1.5 text-left text-xs text-orvelle-text hover:bg-slate-100"
                  >
                    {option.country} +{option.callingCode} — {option.name}
                  </button>
                ))}
                {filteredCountries.length === 0 && (
                  <p className="px-2 py-1.5 text-xs text-slate-500">No matching countries.</p>
                )}
              </div>
            </div>
          )}
        </div>
        <input
          ref={numberInputRef}
          id={`${id}-number`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          maxLength={15 - callingCode.length}
          aria-invalid={showValidationError}
          aria-describedby={showValidationError ? `${id}-error` : undefined}
          onBlur={() => setTouched(true)}
          onInvalid={() => setTouched(true)}
          value={nationalNumber}
          onChange={handleNumberChange}
          placeholder={getNumberPlaceholder(country)}
          className={`min-w-0 flex-1 rounded-r-lg border bg-white px-3.5 py-2.5 text-sm text-orvelle-text placeholder:text-orvelle-muted focus:z-10 focus:outline-none focus:ring-2 focus:ring-orvelle-champagne/30 transition-all ${
            showValidationError
              ? 'border-rose-500 focus:border-rose-500'
              : 'border-slate-300 focus:border-orvelle-champagne'
          }`}
        />
      </div>
      {(showValidationError || helperText) && (
        <p
          id={showValidationError ? `${id}-error` : undefined}
          role={showValidationError ? 'alert' : undefined}
          className={`mt-1.5 text-xs ${showValidationError ? 'text-rose-600' : 'text-slate-500'}`}
        >
          {showValidationError ? PHONE_VALIDATION_MESSAGE : helperText}
        </p>
      )}
    </div>
  );
};
