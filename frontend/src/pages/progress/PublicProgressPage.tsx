import { Link, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo, Card, CardHeader, EmptyState, StatusBadge } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useGsapScrollReveal } from '@/hooks/useGsapReveal';
import { formatDate } from '@/utils/formatters';

export function PublicProgressPage() {
  const { token } = useParams<{ token: string }>();
  const { shareLinks, learners } = useAppData();
  const revealRef = useGsapScrollReveal<HTMLDivElement>('[data-scroll-item]', [token]);

  const link = shareLinks.find((s) => s.token === token);
  const learner = link ? learners.find((l) => l.id === link.learnerId) : undefined;

  if (!link || !link.active || !learner) {
    return (
      <div className="min-h-dvh bg-brand-cream flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-5">
          <div className="flex justify-center">
            <BrandLogo surface="light" />
          </div>
          <EmptyState
            icon={<Lock className="h-6 w-6" />}
            title="This progress link is unavailable"
            description="The link may have expired or been disabled by the learner. Sensitive details remain private."
          />
          <div className="text-center">
            <Link to="/login" className="text-xs font-semibold text-brand-purple hover:underline">
              Sign in to FirstGear
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={revealRef} className="min-h-dvh bg-brand-cream px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <BrandLogo surface="light" />
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-status-success/30 bg-status-success-bg px-3 py-1 text-xs font-medium text-[#246850]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Read-Only Progress Report • Expires {formatDate(link.expiresAt)}
          </span>
        </header>

        <Card data-scroll-item tone="purple" padding="lg">
          <span className="text-xs font-semibold uppercase tracking-wide text-brand-gold">
            FirstGear Verified Training Summary
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            {learner.name.split(' ')[0]}’s {learner.courseName} Progress
          </h1>
          <p className="mt-1 text-sm text-white/80">
            Completed {learner.completedLessons} of {learner.totalLessons} practical sessions (
            {learner.progressPercent}% syllabus completion).
          </p>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-pill bg-white/15">
            <div
              className="h-full rounded-pill bg-brand-gold"
              style={{ width: `${learner.progressPercent}%` }}
            />
          </div>
        </Card>

        {link.includeSkills && (
          <Card data-scroll-item>
            <CardHeader title="Driving Skill Ratings" subtitle="Evaluated by certified academy instructor" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {learner.skills.map((skill) => (
                <div
                  key={skill.skill}
                  className="flex items-center justify-between rounded-panel border border-line bg-brand-cream-soft/65 px-3.5 py-2.5"
                >
                  <span className="text-sm font-semibold text-ink-primary">{skill.skill}</span>
                  <StatusBadge label={skill.rating} />
                </div>
              ))}
            </div>
          </Card>
        )}

        {link.includePracticeTests && learner.practiceTests.length > 0 && (
          <Card data-scroll-item>
            <CardHeader
              title="Theory & Road-Sign Practice Summary"
              action={<Award className="h-4 w-4 text-brand-gold" aria-hidden="true" />}
            />
            <div className="divide-y divide-line">
              {learner.practiceTests.map((pt) => (
                <div key={pt.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
                    <span>{pt.title}</span>
                  </div>
                  <span className="font-bold tabular-nums">
                    {pt.score}/{pt.totalQuestions}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        <footer className="text-center text-xs text-ink-secondary pt-2">
          Privacy notice: Personal contact details, identity documents, fees, and licence numbers are
          excluded from shared links.
        </footer>
      </div>
    </div>
  );
}
