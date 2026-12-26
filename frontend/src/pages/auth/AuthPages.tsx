import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BrandLogo, Button, Card, Input, useToast } from '@/components';
import { getHomeRouteForRole, useAuth } from '@/context/AuthContext';
import { authApi } from '@/services/api/firstGearServices';
import { useGsapStagger } from '@/hooks/useGsapReveal';
import type { UserRole } from '@/types/domain';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const ROLE_CARDS: Array<{ role: UserRole; title: string; email: string; desc: string }> = [
  { role: 'OWNER', title: 'Owner / Admin', email: 'alex@firstgearpune.in', desc: 'Full finances, fleet, fraud & KPIs' },
  { role: 'STAFF', title: 'Front Desk Staff', email: 'sneha@firstgearpune.in', desc: 'Enquiries, bookings & fee entry' },
  { role: 'INSTRUCTOR', title: 'Instructor', email: 'vikram@firstgearpune.in', desc: 'Today’s lessons, attendance & skills' },
  { role: 'LEARNER', title: 'Learner', email: 'aarav.joshi@gmail.com', desc: 'Credits, logbook, licence & share' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading } = useAuth();
  const { pushToast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const containerRef = useGsapStagger<HTMLDivElement>({ selector: '[data-animate-card]', deps: [] });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'alex@firstgearpune.in',
      password: 'FirstGear#2026',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const signedIn = await login(values.email, values.password);
      pushToast({
        tone: 'success',
        title: `Signed in as ${signedIn.name}`,
        description: `Redirected to ${signedIn.roleLabel} workspace.`,
      });
      navigate(getHomeRouteForRole(signedIn.role));
    } catch {
      pushToast({ tone: 'error', title: 'Sign-in failed', description: 'Check your credentials.' });
    }
  };

  const quickLoginRole = async (role: UserRole, email: string) => {
    setValue('email', email);
    const signedIn = await login(email, 'FirstGear#2026', role);
    navigate(getHomeRouteForRole(signedIn.role));
  };

  return (
    <div
      ref={containerRef}
      className="min-h-dvh bg-brand-cream flex flex-col justify-center px-4 py-10 sm:px-6"
    >
      <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-12 items-stretch">
        {/* Left Brand Panel */}
        <section
          data-animate-card
          data-surface="dark"
          className="lg:col-span-5 rounded-card bg-brand-purple p-7 sm:p-8 text-white flex flex-col justify-between shadow-elevated"
        >
          <div>
            <BrandLogo surface="dark" />
            <h1 className="mt-8 font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
              Run every lesson, vehicle, and RTO milestone in one calm workspace.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              FirstGear unifies enquiries, conflict-free dual-control vehicle scheduling, digital
              learner logbooks, fee ledgers, and compliance reminders.
            </p>
          </div>

          <div className="mt-8 rounded-panel border border-white/15 bg-brand-purple-dark/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-gold">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Instant Role Preview</span>
            </div>
            <p className="mt-1 text-xs text-white/75">
              Choose a role below to inspect its dedicated workspace and permissions:
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {ROLE_CARDS.map((card) => (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => quickLoginRole(card.role, card.email)}
                  className="flex items-center justify-between rounded-control border border-white/15 bg-white/5 px-3 py-2 text-left hover:bg-white/15 transition-colors"
                >
                  <div>
                    <span className="block text-xs font-semibold text-white">{card.title}</span>
                    <span className="block text-[11px] text-white/70">{card.desc}</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-brand-gold shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Login Form */}
        <Card data-animate-card padding="lg" className="lg:col-span-7 flex flex-col justify-center">
          <div className="mx-auto w-full max-w-md">
            <h2 className="font-display text-2xl font-bold text-ink-primary">Sign in to FirstGear</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Use your school credentials or pick a role workspace on the left.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                required
                error={errors.email?.message}
                {...register('email')}
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="pr-11"
                  error={errors.password?.message}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-[31px] flex h-8 w-8 items-center justify-center rounded-control text-ink-secondary hover:bg-brand-cream hover:text-ink-primary"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs">
                <Link
                  to="/forgot-password"
                  className="font-medium text-brand-purple hover:underline"
                >
                  Forgot password?
                </Link>
                <span className="text-ink-muted">Asia/Kolkata (IST)</span>
              </div>

              <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                Sign in
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await authApi.requestPasswordReset(email.trim());
      setSentMessage(res.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-brand-cream flex items-center justify-center px-4 py-10">
      <Card padding="lg" className="w-full max-w-md">
        <BrandLogo surface="light" />
        <h1 className="mt-6 font-display text-xl font-bold text-ink-primary">Reset your password</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Enter your registered FirstGear email to receive a password reset link.
        </p>

        {sentMessage ? (
          <div className="mt-5 rounded-panel border border-status-success/30 bg-status-success-bg p-4 text-sm text-ink-primary">
            <p className="font-medium">{sentMessage}</p>
            <div className="mt-3 flex gap-3 text-xs">
              <Link to="/reset-password" className="font-semibold text-brand-purple hover:underline">
                Open reset password screen
              </Link>
              <Link to="/login" className="text-ink-secondary hover:underline">
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Registered email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@firstgearpune.in"
            />
            <Button type="submit" className="w-full" isLoading={loading}>
              Send reset link
            </Button>
            <div className="text-center text-xs">
              <Link to="/login" className="font-medium text-brand-purple hover:underline">
                Return to Sign in
              </Link>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    await authApi.resetPassword('demo-token');
    pushToast({ tone: 'success', title: 'Password updated', description: 'Please sign in with your new password.' });
    navigate('/login');
  };

  return (
    <div className="min-h-dvh bg-brand-cream flex items-center justify-center px-4 py-10">
      <Card padding="lg" className="w-full max-w-md">
        <BrandLogo surface="light" />
        <h1 className="mt-6 font-display text-xl font-bold text-ink-primary">Choose a new password</h1>
        <p className="mt-1 text-sm text-ink-secondary">Use at least 8 characters with numbers or symbols.</p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={error}
          />
          <Button type="submit" className="w-full">
            Save new password
          </Button>
        </form>
      </Card>
    </div>
  );
}
