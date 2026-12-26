import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BadgeCheck,
  Calendar,
  Car,
  CreditCard,
  FileText,
  GraduationCap,
  PauseCircle,
  Share2,
} from 'lucide-react';
import { Button, Card, CardHeader, Modal, PageHeader, StatusBadge, useToast } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDate } from '@/utils/formatters';

const PRACTICE_QUIZ = [
  {
    q: 'What does a triangular road sign with a red border signify?',
    options: ['Mandatory instruction', 'Cautionary / Warning sign', 'Informatory sign'],
    answer: 1,
  },
  {
    q: 'Before performing a hill start in a manual car, what prevents rollback?',
    options: ['Holding handbrake until clutch biting point engages', 'Coasting in neutral', 'Pressing horn twice'],
    answer: 0,
  },
  {
    q: 'Earliest eligibility for a permanent Driving Licence test is:',
    options: ['7 days after LL issue', '30 days after LL issue', 'Same day as LL issue'],
    answer: 1,
  },
];

export function LearnerDashboardPage() {
  const { user } = useAuth();
  const { learners, bookings, licences, vehicles } = useAppData();
  const { pushToast } = useToast();

  const learner = learners.find((l) => l.id === (user?.learnerId ?? 'lrn-1')) ?? learners[0];
  const nextLesson = bookings.find((b) => b.learnerId === learner?.id && b.status === 'Scheduled');
  const licence = licences.find((lc) => lc.learnerId === learner?.id);
  const assignedVehicle = vehicles.find((v) => v.category === learner?.preferredVehicleType) ?? vehicles[0];

  const [quizOpen, setQuizOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  if (!learner) return null;

  const remaining = Math.max(0, learner.totalLessons - learner.completedLessons);

  const handleSubmitQuiz = () => {
    const score = PRACTICE_QUIZ.reduce((acc, item, idx) => (answers[idx] === item.answer ? acc + 1 : acc), 0);
    pushToast({
      tone: score >= 2 ? 'success' : 'warning',
      title: `Practice Quiz Score: ${score}/${PRACTICE_QUIZ.length}`,
      description: score >= 2 ? 'Great road-rule readiness!' : 'Review traffic signs in Digital Logbook.',
    });
    setQuizOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${learner.name.split(' ')[0]}!`}
        subtitle={`${learner.courseName} • Enrollment ${learner.enrollmentCode}`}
        badge={<StatusBadge label={learner.status} />}
        actions={
          <>
            <Link to="/course-freeze">
              <Button variant="outline" size="sm" leftIcon={<PauseCircle className="h-4 w-4" />}>
                Freeze Request
              </Button>
            </Link>
            <Link to="/progress-sharing">
              <Button variant="primary" size="sm" leftIcon={<Share2 className="h-4 w-4" />}>
                Share Progress
              </Button>
            </Link>
          </>
        }
      />

      {/* Course Progress Banner */}
      <Card tone="purple" padding="lg">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:items-center">
          <div className="md:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-brand-gold">
              Active Course Progress
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {learner.completedLessons} of {learner.totalLessons} Lessons Completed
            </h2>
            <p className="mt-1 text-sm text-white/80">
              {remaining} lesson(s) remaining • {learner.reservedCredits} currently booked
            </p>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-pill bg-white/15">
              <div className="h-full rounded-pill bg-brand-gold" style={{ width: `${learner.progressPercent}%` }} />
            </div>
          </div>
          <div className="rounded-panel border border-white/15 bg-brand-purple-dark/70 p-4 text-center">
            <span className="text-xs text-white/75">Completion</span>
            <p className="mt-1 font-display text-3xl font-extrabold text-brand-gold tabular-nums">
              {learner.progressPercent}%
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-purple">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Upcoming Lesson</span>
          </div>
          {nextLesson ? (
            <div className="mt-3">
              <p className="font-display text-base font-bold tabular-nums">
                {formatDate(nextLesson.date)} • {nextLesson.startTime}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Lesson #{nextLesson.lessonNumber} with {nextLesson.instructorName}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-ink-secondary">No upcoming booking yet.</p>
          )}
          <Link to="/bookings" className="mt-3 inline-block text-xs font-semibold text-brand-purple hover:underline">
            Manage bookings →
          </Link>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-purple">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>Instructor & Vehicle</span>
          </div>
          <p className="mt-3 font-display text-base font-bold">{learner.assignedInstructorName}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
            <Car className="h-3.5 w-3.5" aria-hidden="true" />
            {assignedVehicle?.name}
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-purple">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            <span>Payment Status</span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="font-display text-base font-bold tabular-nums">
              {formatCurrency(learner.amountPaid)}
            </span>
            <StatusBadge label={learner.paymentStatus} />
          </div>
          <p className="mt-1 text-xs text-ink-secondary tabular-nums">
            Total fee: {formatCurrency(learner.totalFee)}
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-purple">
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            <span>Licence Status</span>
          </div>
          <div className="mt-3">
            <StatusBadge label={licence?.stage ?? learner.licenceStatus} />
          </div>
          <p className="mt-2 text-xs text-ink-secondary tabular-nums">
            {licence?.licenceNumber ?? 'Application pending'}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Skill Progress Highlights"
            action={
              <Link to="/progress" className="text-xs font-semibold text-brand-purple hover:underline">
                All 9 skills
              </Link>
            }
          />
          <div className="space-y-3">
            {learner.skills.slice(0, 5).map((s) => (
              <div key={s.skill} className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink-primary">{s.skill}</span>
                <StatusBadge label={s.rating} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Digital Logbook & Practice Tests"
            action={<Award className="h-4 w-4 text-brand-gold" aria-hidden="true" />}
          />
          <p className="text-sm text-ink-secondary">
            Review your chronological lesson timeline or take a quick RTO road-sign mock quiz.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/logbook">
              <Button variant="secondary" leftIcon={<FileText className="h-4 w-4" />}>
                Open Digital Logbook
              </Button>
            </Link>
            <Button variant="outline" onClick={() => setQuizOpen(true)}>
              Take Practice Test
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        title="RTO Road-Sign Quick Practice Test"
        footer={
          <>
            <Button variant="outline" onClick={() => setQuizOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitQuiz}>Submit Quiz</Button>
          </>
        }
      >
        <div className="space-y-5">
          {PRACTICE_QUIZ.map((item, idx) => (
            <fieldset key={idx} className="space-y-2 rounded-panel border border-line p-3.5">
              <legend className="px-1 text-sm font-semibold text-ink-primary">
                {idx + 1}. {item.q}
              </legend>
              {item.options.map((opt, optIdx) => (
                <label key={optIdx} className="flex items-center gap-2 text-xs cursor-pointer py-1">
                  <input
                    type="radio"
                    name={`q-${idx}`}
                    checked={answers[idx] === optIdx}
                    onChange={() => setAnswers((prev) => ({ ...prev, [idx]: optIdx }))}
                    className="h-4 w-4 accent-brand-purple"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      </Modal>
    </div>
  );
}
