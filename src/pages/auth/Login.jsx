import React, { useEffect, useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { Building2, Shield, User, Utensils, Sparkles, Wrench, Mail } from 'lucide-react';
import { NestnnLogo } from '../../components/ui/NestnnLogo';
import { Modal } from '../../components/ui/Modal';
import { RegisterForm } from './Register';
import './loginResponsive.css';

export const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMode, setLoginMode] = useState('password'); // password | invite
  const [loading, setLoading] = useState(false);
  const [showDemoWorkspaces, setShowDemoWorkspaces] = useState(false);
  const [showRegister, setShowRegister] = useState(Boolean(location.state?.openRegister));
  const registrationMessage = location.state?.registrationMessage;

  useEffect(() => {
    if (!location.state?.openRegister) return;
    setShowRegister(true);
    navigate('/login', {
      replace: true,
      state: { ...location.state, openRegister: undefined }
    });
  }, [location.state, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (loginMode === 'invite') {
        const res = await api.post('/auth/verify-invite-otp', { email, otp });
        if (res.data.success) {
          const params = new URLSearchParams({
            token: res.data.data.setPasswordToken,
            email
          });
          navigate(`/set-password?${params.toString()}`);
        }
        return;
      }

      const data = await login(email, password);
      if (data?.code === 'MUST_SET_PASSWORD' || data?.data?.code === 'MUST_SET_PASSWORD') {
        setLoginMode('invite');
        return;
      }
      const { user, hotel } = data.data;
      const registrationStatus = hotel?.registrationStatus
        || (hotel?.status === 'pending_approval' ? 'pending' : hotel?.status === 'rejected' ? 'rejected' : 'approved');
      const paidThrough = hotel?.currentSubscription?.endDate
        && new Date(hotel.currentSubscription.endDate) > new Date();
      const hasActiveSubscription = hotel?.currentSubscription
        && ['active', 'canceled', 'trialing'].includes(hotel.currentSubscription.status)
        && paidThrough;
      const target = user.role === 'super_admin' ? '/superadmin'
        : registrationStatus === 'pending' ? '/registration/pending'
          : registrationStatus === 'rejected' ? '/registration/rejected'
            : registrationStatus === 'suspended' || hotel?.status === 'suspended' ? '/registration/suspended'
              : !hasActiveSubscription ? '/subscription'
                : data.data.homePath || '/dashboard';
      navigate(target);
    } catch (err) {
      if (err?.response?.data?.code === 'MUST_SET_PASSWORD') {
        setLoginMode('invite');
      }
      // API error toast is shown by the shared axios/toast handler
    } finally {
      setLoading(false);
    }
  };

  const handleDemoWorkspace = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setShowDemoWorkspaces(false);
  };

  const demoAccounts = [
    { label: 'Product Admin', email: 'superadmin@grandstayhms.com', pass: 'AdminPassword123!', icon: Shield, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
    { label: 'Grand Regal GM', email: 'admin@grandregal.com', pass: 'HotelPassword123!', icon: Building2, color: 'text-brand-600 bg-brand-50 border-brand-200' },
    { label: 'Continental GM', email: 'ranjithraja325@gmail.com', pass: 'HotelPassword123!', icon: Building2, color: 'text-amber-700 bg-amber-50 border-amber-200' },
    { label: 'Front Desk', email: 'reception@grandregal.com', pass: 'StaffPassword123!', icon: User, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
    { label: 'Restaurant Chef', email: 'chef@grandregal.com', pass: 'StaffPassword123!', icon: Utensils, color: 'text-amber-600 bg-amber-50 border-amber-200' },
    { label: 'Housekeeping', email: 'cleaning@grandregal.com', pass: 'StaffPassword123!', icon: Sparkles, color: 'text-purple-600 bg-purple-50 border-purple-200' },
    { label: 'Maintenance', email: 'tech@grandregal.com', pass: 'StaffPassword123!', icon: Wrench, color: 'text-slate-700 bg-slate-100 border-slate-300' },
    { label: 'Continental Desk', email: 'receptionist@continental.com', pass: 'StaffPassword123!', icon: User, color: 'text-teal-700 bg-teal-50 border-teal-200' }
  ];

  return (
    <main className="login-portal h-[100dvh] max-h-[100dvh] min-w-0 max-w-[100vw] bg-[#fbf8f3] lg:bg-[#d8cec1] lg:p-3 xl:p-5">
      <section className="mx-auto h-full min-h-0 min-w-0 max-w-[1500px] bg-[#fbf8f3] lg:rounded-[28px] lg:bg-[#f7f4ef] lg:shadow-[0_24px_80px_rgba(41,24,16,0.28)]">
        <div className="grid h-full min-h-0 lg:grid-cols-[58%_42%]">
          <div
            className="login-brand-panel relative hidden overflow-hidden bg-cover bg-center lg:block"
            style={{ backgroundImage: "url('/login-landscape.jpg?v=old')" }}
          >
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(26,25,22,0.42),rgba(26,25,22,0.04)_62%,rgba(26,25,22,0.18))]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,12,12,0.18),transparent_30%,rgba(12,12,12,0.42))]" />

            <div className="absolute left-10 right-10 top-8 flex items-center justify-between text-white">
              <div className="rounded-full border border-white/25 bg-black/15 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.25em] backdrop-blur-md">
                Nestnn · Hospitality Suite
              </div>
              <span className="hidden text-xs font-medium text-white/80 xl:block">Your hotel, beautifully managed</span>
            </div>

            <div className="absolute bottom-10 left-10 right-10 text-white xl:bottom-14 xl:left-14">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.34em] text-[#edcf91]">Welcome to hospitality</p>
              <h1 className="max-w-xl text-5xl font-light leading-[0.9] tracking-[-0.045em] xl:text-7xl">
                Every stay,
                <span className="block font-serif italic">exceptional.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-6 text-white/75">
                One elegant workspace for operations, guests and the people who make every stay memorable.
              </p>
            </div>
          </div>

          <div className="login-form-column relative flex min-h-0 items-center justify-center">
            <div className="login-card relative w-full min-w-0 px-0 py-0">
              <div className="login-brand flex justify-center lg:justify-start">
                <NestnnLogo size="lg" className="login-logo" />
              </div>

              <div className="login-mobile-banner relative overflow-hidden shadow-[0_12px_30px_rgba(65,40,25,0.18)] lg:hidden">
                <img
                  src="/login-landscape.jpg?v=old"
                  alt=""
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#28180f]/90 via-[#28180f]/10 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 sm:bottom-6 sm:left-8">
                  <p className="login-banner-eyebrow mb-1.5 font-extrabold uppercase tracking-[0.2em] text-[#f4bd63]">
                    Welcome to hospitality
                  </p>
                  <p className="login-banner-title font-serif italic leading-tight text-white">
                    Every stay, exceptional.
                  </p>
                </div>
              </div>

              <div className="login-heading">
                <p className="login-eyebrow font-bold uppercase tracking-[0.22em] text-[#b17c35]">Secure workspace</p>
                <h2 className="break-words font-black tracking-tight text-[#452718]">Welcome back</h2>
                <p className="login-sub mt-1 text-[#83796f]">Sign in to manage your hotel operations.</p>
              </div>

              {registrationMessage && (
                <div role="status" className="login-alert border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800">
                  {registrationMessage}
                </div>
              )}

              <form className="login-form" onSubmit={handleSubmit}>
                <div className="relative">
                  <Input
                    label="Work Email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@hotel.com"
                    className="rounded-xl border-[#e4d7c7] bg-white sm:pl-12"
                  />
                  <span className="pointer-events-none absolute bottom-0 left-0 z-10 hidden h-[var(--lp-input-h)] items-center pl-4 sm:flex">
                    <Mail className="login-field-icon text-[#9b8a78]" />
                  </span>
                </div>

                {loginMode === 'password' ? (
                  <PasswordInput
                    label="Password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="!h-[var(--lp-input-h)] !min-h-[var(--lp-input-h)] !rounded-[var(--lp-radius)] !text-[length:var(--lp-body)]"
                  />
                ) : (
                  <Input
                    label="Login code"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit login code from email"
                    className="rounded-xl border-[#e4d7c7] bg-white tracking-[0.3em]"
                  />
                )}

                <div className="login-meta flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => setLoginMode((mode) => (mode === 'password' ? 'invite' : 'password'))}
                    className="shrink-0 font-bold text-[#9c6b2c] hover:text-[#704619]"
                  >
                    {loginMode === 'password' ? 'Have a login code?' : 'Use password instead'}
                  </button>
                  {loginMode === 'password' ? (
                    <Link to="/forgot-password" className="shrink-0 font-bold text-[#9c6b2c] hover:text-[#704619]">
                      Forgot password?
                    </Link>
                  ) : (
                    <span className="text-xs text-slate-400">Check your work email for the login code</span>
                  )}
                </div>

                <Button type="submit" loading={loading} className="w-full rounded-xl bg-[#4b2818] font-bold shadow-[0_8px_18px_rgba(75,40,24,0.16)] hover:bg-[#382015]" size="lg">
                  {loginMode === 'invite' ? 'Verify OTP' : 'Sign in'}
                </Button>
              </form>

              <button
                type="button"
                onClick={() => setShowDemoWorkspaces(true)}
                className="login-demo-trigger w-full border-t border-slate-200 text-center font-bold uppercase tracking-[0.18em] text-slate-400 transition-colors hover:text-[#9c6b2c]"
              >
                Demo workspace
              </button>

              <p className="login-register text-center text-slate-500">
                Creating a new property?{' '}
                <button
                  type="button"
                  onClick={() => setShowRegister(true)}
                  className="font-bold text-[#9c6b2c] hover:text-[#704619]"
                >
                  Create account
                </button>
              </p>
            </div>
          </div>
        </div>
      </section>

      <Modal
        isOpen={showDemoWorkspaces}
        onClose={() => setShowDemoWorkspaces(false)}
        title="Choose a demo workspace"
        subtitle="Select a role to prefill the sign-in credentials."
        maxWidth="max-w-2xl"
        footer={(
          <Button type="button" variant="ghost" onClick={() => setShowDemoWorkspaces(false)}>
            Cancel
          </Button>
        )}
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {demoAccounts.map((account) => {
            const Icon = account.icon;
            return (
              <button
                key={account.label}
                type="button"
                onClick={() => handleDemoWorkspace(account.email, account.pass)}
                className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${account.color}`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-current/10 bg-white/70">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{account.label}</span>
                  <span className="mt-0.5 block truncate text-[10px] opacity-70">Prefill demo credentials</span>
                </span>
              </button>
            );
          })}
        </div>
      </Modal>

      <Modal
        isOpen={showRegister}
        onClose={() => setShowRegister(false)}
        title="Register Your Hotel"
        subtitle="Submit your hotel details for Super Admin approval."
        maxWidth="max-w-2xl"
      >
        <div className="login-register-modal">
          <RegisterForm
            onSuccess={(msg) => {
              setShowRegister(false);
              navigate('/login', { replace: true, state: { registrationMessage: msg } });
            }}
            onRequestSignIn={() => setShowRegister(false)}
          />
        </div>
      </Modal>
    </main>
  );
};
