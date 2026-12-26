import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { USE_LIVE_API, authApi } from '../../services/api';
import type { UserRole } from '../../types';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button, InputField } from '../../components/common/UI';
import { CRAFT_EASE } from '../../components/motion/CraftPrimitives';
import portalRoadImg from '../../assets/images/portal_driving_road_1798315162817.jpg';

const ROLE_EMAILS: Record<UserRole, string> = {
  owner: 'alex.morgan@driveeaze.edu',
  staff: 'maya.patel@driveeaze.edu',
  instructor: 'sarah.j@driveeaze.edu',
  learner: 'emily.white@mail.com',
};

const ROLE_TITLES: Record<UserRole, string> = {
  owner: 'Owner / Admin Portal',
  staff: 'Staff Portal',
  instructor: 'Instructor Portal',
  learner: 'Learner Portal',
};

const AuthLayout: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-[#23182F] p-4 sm:p-6">
    <div className="mb-4 flex w-full max-w-4xl items-center justify-between text-xs text-white/75">
      <Link
        to="/portals"
        className="inline-flex items-center gap-1.5 font-medium hover:text-white transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Portals
      </Link>
      <Link to="/" className="font-medium hover:text-white transition-colors">
        Back to DriveEaze website
      </Link>
    </div>

    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: CRAFT_EASE }}
      className="grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-[#FAF7ED] shadow-[0_32px_80px_rgba(12,7,20,0.45)] md:grid-cols-2"
    >
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#2B1D3B] p-10 text-white md:flex">
        <img
          src={portalRoadImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#23182F] via-[#2B1D3B]/70 to-[#23182F]/80" />
        <Link to="/" className="relative z-10 w-fit" aria-label="DriveEaze home">
          <BrandLogo />
        </Link>
        <div className="relative z-10 space-y-3">
          <h2 className="font-display text-3xl font-bold tracking-tight leading-tight">
            Run every lesson, car, and learner with calm clarity.
          </h2>
          <p className="text-sm text-white/78 leading-relaxed">
            DriveEaze unifies scheduling, dual-control fleet dispatch, RTO readiness, digital logbooks, and fee collection inside one connected workspace.
          </p>
        </div>
        <p className="relative z-10 text-xs font-medium text-[#E8B94F]">DriveEaze Driving School Platform</p>
      </div>
      <div className="flex flex-col justify-center p-7 sm:p-10">
        <div className="mb-6 md:hidden">
          <Link to="/" className="w-fit inline-block" aria-label="DriveEaze home">
            <BrandLogo darkText />
          </Link>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#29242F]">{title}</h1>
        <p className="mt-1 text-xs text-[#77717B]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </motion.div>
  </div>
);

export const LoginPage: React.FC<{ initialRole?: UserRole }> = ({ initialRole }) => {
  const { login, isAuthenticated, role: activeRole } = useApp();
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>(initialRole ?? 'owner');
  const [email, setEmail] = useState(USE_LIVE_API ? '' : ROLE_EMAILS[initialRole ?? 'owner']);
  const [password, setPassword] = useState(USE_LIVE_API ? '' : '••••••••••••');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialRole) {
      setRole(initialRole);
      if (!USE_LIVE_API) {
        setEmail(ROLE_EMAILS[initialRole]);
      }
    }
  }, [initialRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (USE_LIVE_API) {
      setSubmitting(true);
      try {
        const { profile } = await authApi.login(email.trim(), password);
        login(profile.role, profile);
        navigate('/dashboard');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in. Please verify your credentials.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    login(role);
    navigate('/');
  };

  return (
    <AuthLayout
      title={initialRole ? ROLE_TITLES[initialRole] : 'Sign in to DriveEaze'}
      subtitle={
        initialRole
          ? 'Sign in with your account credentials to continue to your workspace.'
          : 'Select a workspace role and continue to your dashboard.'
      }
    >
      {isAuthenticated && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#EAE5DC] bg-white px-3 py-2 text-[11.5px] text-[#5B5560]">
          <span>
            Signed in as <strong className="capitalize text-[#29242F]">{activeRole}</strong>.
          </span>
          <Link to="/dashboard" className="font-semibold text-[#49365F] hover:underline whitespace-nowrap">
            Open dashboard
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#EFE9DA] p-1.5">
          {([
            ['owner', 'Owner / Admin'],
            ['staff', 'Front Desk Staff'],
            ['instructor', 'Instructor'],
            ['learner', 'Learner'],
          ] as [UserRole, string][]).map(([r, label]) => {
            const active = role === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  setEmail(ROLE_EMAILS[r]);
                }}
                className={`relative rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#5B5560] hover:text-[#29242F]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="fg-login-role"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-[#382747]"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <InputField label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <InputField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#77717B]">
            {USE_LIVE_API ? 'Connected to DriveEaze backend API' : 'Demo frontend sign-in mode'}
          </span>
          <Link to="/forgot-password" className="font-semibold text-[#49365F] hover:underline">
            Forgot password?
          </Link>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#F3B8B4] bg-[#FDECEC] px-3 py-2 text-xs font-medium text-[#A32924]">
            {errorMsg}
          </div>
        )}

        <Button type="submit" variant="primary" className="w-full h-11" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Continue to Dashboard'} <ArrowRight className="h-4 w-4" />
        </Button>

        <p className="text-center text-[11px] text-[#77717B]">
          Role selection only routes to the matching demo workspace. Server-side authorization controls real permissions.
        </p>
      </form>
    </AuthLayout>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your account email and we will send a recovery link.">
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-[#DFF2EB] p-4 text-xs text-[#22664E]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Recovery instructions queued for <strong>{email}</strong>. Proceed to set a new password.</span>
          </div>
          <Link to="/reset-password" className="block">
            <Button variant="primary" className="w-full">Open Reset Password</Button>
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-4"
        >
          <InputField label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" variant="primary" className="w-full">Send Recovery Link</Button>
          <div className="text-center">
            <Link to="/login" className="text-xs font-semibold text-[#49365F] hover:underline">
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  return (
    <AuthLayout title="Choose a new password" subtitle="Use at least 8 characters for strong account protection.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pw.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
          }
          if (pw !== confirm) {
            setError('Passwords do not match.');
            return;
          }
          navigate('/login');
        }}
        className="space-y-4"
      >
        {error && <p className="rounded-xl bg-[#FAE2E0] p-2.5 text-xs text-[#9C3B36]">{error}</p>}
        <InputField label="New Password" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} />
        <InputField label="Confirm Password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" variant="primary" className="w-full">Update Password</Button>
      </form>
    </AuthLayout>
  );
};
