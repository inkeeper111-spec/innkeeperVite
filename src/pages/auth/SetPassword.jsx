import React, { useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ChevronsLeft } from 'lucide-react';
import api from '../../api/axios';
import { NestnnLogo } from '../../components/ui/NestnnLogo';

const policyError = (password) => {
  if (!password) return '';
  const errors = [];
  if (password.length < 12) errors.push('at least 12 characters');
  if (!/[A-Z]/.test(password)) errors.push('one uppercase letter');
  if (!/[a-z]/.test(password)) errors.push('one lowercase letter');
  if (!/\d/.test(password)) errors.push('one number');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('one special character');
  if (errors.length) return `Password must contain: ${errors.join(', ')}`;
  if (password.trim().toLowerCase().includes('password')) {
    return 'Password must not contain your name or the word password';
  }
  return '';
};

export const SetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const mismatch = useMemo(
    () => Boolean(newPassword && confirm && newPassword !== confirm),
    [newPassword, confirm]
  );
  const disabled = !token || !newPassword || !confirm || mismatch || Boolean(passwordError) || Boolean(confirmError) || loading;

  const onCapsCheck = (event) => {
    setCapsOn(Boolean(event.getModifierState && event.getModifierState('CapsLock')));
  };

  const validatePassword = (value) => {
    const message = policyError(value);
    setPasswordError(message);
    return message;
  };

  const validateConfirm = (value, current = newPassword) => {
    if (!value) {
      setConfirmError('');
      return;
    }
    if (current && value !== current) {
      setConfirmError('New password and Confirm password must be the same.');
      return;
    }
    if (policyError(current)) {
      setConfirmError('Please fix the new password first.');
      return;
    }
    setConfirmError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!token) {
      setFormError('Missing set-password token. Verify your login code again.');
      return;
    }
    const nextPolicyError = validatePassword(newPassword);
    if (nextPolicyError) return;
    if (newPassword !== confirm) {
      setConfirmError('New password and Confirm password must be the same.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      navigate('/login');
    } catch (err) {
      setFormError(err.response?.data?.message || 'Could not set password.');
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = (invalid) => `h-12 w-full rounded-2xl border bg-white/10 px-4 pl-10 pr-12 text-white shadow-inner placeholder:text-white/70 focus:outline-none ${
    invalid
      ? 'border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500'
      : 'border-[#edcf91]/70 focus:border-[#edcf91] focus:ring-1 focus:ring-[#edcf91]'
  }`;

  return (
    <main
      className="relative flex min-h-screen w-full items-center justify-end overflow-hidden bg-[#1a1916] bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/login-landscape.jpg?v=old')" }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(26,25,22,0.28),rgba(26,25,22,0.45))]" />
      <div className="relative mr-6 w-[380px] max-w-sm lg:mr-16">
        <span className="pointer-events-none absolute -left-24 top-10 h-56 w-56 rounded-full bg-[#edcf91]/10 blur-3xl" />
        <span className="pointer-events-none absolute -right-20 bottom-10 h-48 w-48 rounded-full bg-white/10 blur-3xl" />

        <div className="relative rounded-[28px] bg-white/10 p-7 shadow-xl ring-1 ring-[#edcf91]/60 backdrop-blur-xl sm:p-8">
          <div className="mb-3 flex justify-center">
            <NestnnLogo size="lg" />
          </div>

          <div className="mb-6 flex flex-col items-center justify-center gap-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#edcf91]">Reset Password</h1>
            <p className="text-sm text-white">Set a new password for your account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {email && (
              <div className="relative w-full">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white" aria-hidden />
                <input
                  type="text"
                  value={email}
                  disabled
                  className="h-12 w-full cursor-not-allowed rounded-2xl border border-[#edcf91]/60 bg-white/10 pl-10 pr-4 text-white shadow-inner"
                />
              </div>
            )}

            <div className="relative w-full">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white" aria-hidden />
              <input
                type={showNew ? 'text' : 'password'}
                placeholder="New password"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  validatePassword(event.target.value);
                  if (confirm) validateConfirm(confirm, event.target.value);
                }}
                onKeyUp={onCapsCheck}
                onBlur={() => validatePassword(newPassword)}
                autoComplete="new-password"
                required
                className={fieldClass(Boolean(passwordError))}
              />
              <button
                type="button"
                onClick={() => setShowNew((current) => !current)}
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-white focus:outline-none"
                aria-label={showNew ? 'Hide password' : 'Show password'}
              >
                {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {passwordError && <p className="-mt-2 pl-1 text-xs text-red-300">{passwordError}</p>}

            <div className="relative w-full">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white" aria-hidden />
              <input
                type={showConfirm ? 'text' : 'password'}
                placeholder="Confirm password"
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  validateConfirm(event.target.value);
                }}
                onKeyUp={onCapsCheck}
                onBlur={() => validateConfirm(confirm)}
                autoComplete="new-password"
                required
                className={fieldClass(Boolean(confirmError) || mismatch)}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((current) => !current)}
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-white focus:outline-none"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {(confirmError || mismatch) && (
              <p className="-mt-2 pl-1 text-xs text-red-300">{confirmError || 'Passwords do not match'}</p>
            )}
            {capsOn && <p className="text-xs text-amber-200">Caps Lock is on.</p>}
            {formError && <p className="text-xs text-red-300">{formError}</p>}

            <div className="flex flex-col items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={disabled}
                className="h-12 w-40 rounded-xl bg-gradient-to-b from-[#6b3a22] to-[#4b2818] font-semibold text-white shadow-lg transition hover:from-[#7d4630] hover:to-[#382015] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Updating…' : 'Submit'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1 text-sm text-white transition-colors hover:text-[#edcf91] focus:outline-none"
              >
                <ChevronsLeft className="h-5 w-5 shrink-0" />
                <span>Back to login</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
};
