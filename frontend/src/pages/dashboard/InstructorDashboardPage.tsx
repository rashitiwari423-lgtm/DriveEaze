import { useMemo, useState } from 'react';
import { AlertTriangle, Car, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { Booking, SkillProgress } from '@/types/domain';
import { formatDate } from '@/utils/formatters';

export function InstructorDashboardPage() {
  const { user } = useAuth();
  const { bookings, learners, vehicles, updateBookingStatus, updateLearnerSkill, reportVehicleBreakdown } =
    useAppData();
  const { pushToast } = useToast();

  const instructorId = user?.instructorId ?? 'inst-1';
  const myBookings = useMemo(
    () => bookings.filter((b) => b.instructorId === instructorId),
    [bookings, instructorId]
  );
  const todaysLessons = myBookings.filter((b) => b.date === '2026-12-26');
  const upcomingLessons = myBookings.filter((b) => b.date > '2026-12-26' && b.status === 'Scheduled');
  const myLearners = learners.filter((l) => l.assignedInstructorId === instructorId);
  const myVehicle = vehicles[0];

  const [completeModal, setCompleteModal] = useState<Booking | null>(null);
  const [feedback, setFeedback] = useState('');
  const [skillModalLearnerId, setSkillModalLearnerId] = useState<string | null>(null);
  const [skillName, setSkillName] = useState<SkillProgress['skill']>('Clutch');
  const [skillRating, setSkillRating] = useState<SkillProgress['rating']>('Improving');

  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [breakdownVehicleId, setBreakdownVehicleId] = useState(myVehicle?.id ?? '');
  const [breakdownIssue, setBreakdownIssue] = useState('');

  const handleQuickComplete = () => {
    if (!completeModal) return;
    updateBookingStatus(
      completeModal.id,
      'Completed',
      feedback.trim() || 'Completed cleanly on assigned route.',
      45
    );
    pushToast({
      tone: 'success',
      title: 'Lesson completed',
      description: `Marked ${completeModal.learnerName} present & updated Digital Logbook.`,
    });
    setCompleteModal(null);
    setFeedback('');
  };

  const handleQuickSkill = () => {
    if (!skillModalLearnerId) return;
    const score =
      skillRating === 'Competent' ? 88 : skillRating === 'Improving' ? 68 : skillRating === 'Needs Practice' ? 42 : 0;
    updateLearnerSkill(skillModalLearnerId, skillName, skillRating, score, 'Updated via mobile instructor desk.');
    pushToast({ tone: 'success', title: 'Skill saved', description: `${skillName}: ${skillRating}.` });
    setSkillModalLearnerId(null);
  };

  const handleReportBreakdown = (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakdownIssue.trim()) return;
    const activeLesson = todaysLessons.find((b) => b.vehicleId === breakdownVehicleId && b.status === 'Scheduled');
    reportVehicleBreakdown(breakdownVehicleId, activeLesson?.id, breakdownIssue.trim());
    pushToast({
      tone: 'warning',
      title: 'Breakdown reported',
      description: 'Operations alerted for replacement vehicle dispatch.',
    });
    setBreakdownIssue('');
    setBreakdownOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user?.name.split(' ')[0] ?? 'Instructor'}`}
        subtitle="Mobile-first daily roster for 1-tap attendance, completion, skill updates, and breakdown alerts."
        actions={
          <Button
            variant="danger"
            leftIcon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setBreakdownOpen(true)}
          >
            Report Breakdown
          </Button>
        }
      />

      {/* Today's Lessons — Big Touch-Friendly Cards */}
      <section aria-label="Today's lessons" className="space-y-3">
        <h2 className="font-display text-base font-bold text-ink-primary">
          Today’s Lessons ({todaysLessons.length})
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {todaysLessons.map((lesson) => (
            <Card key={lesson.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-purple tabular-nums">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {lesson.startTime}–{lesson.endTime} • Lesson #{lesson.lessonNumber}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-ink-primary">
                    {lesson.learnerName}
                  </h3>
                  <p className="text-xs text-ink-secondary">{lesson.courseName}</p>
                </div>
                <StatusBadge label={lesson.status} />
              </div>

              <div className="rounded-control border border-line bg-brand-cream-soft p-2.5 text-xs text-ink-secondary flex items-center gap-2">
                <Car className="h-4 w-4 text-brand-purple shrink-0" aria-hidden="true" />
                <span>
                  {lesson.vehicleName} ({lesson.vehicleReg})
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {lesson.status !== 'Completed' ? (
                  <Button
                    size="lg"
                    variant="primary"
                    leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setCompleteModal(lesson)}
                  >
                    Complete
                  </Button>
                ) : (
                  <Button size="lg" variant="outline" disabled>
                    Completed
                  </Button>
                )}
                <Button
                  size="lg"
                  variant="secondary"
                  leftIcon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => setSkillModalLearnerId(lesson.learnerId)}
                >
                  Add Progress
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Upcoming Roster" />
          <div className="divide-y divide-line">
            {upcomingLessons.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">{b.learnerName}</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {formatDate(b.date)} • {b.startTime}–{b.endTime} • {b.vehicleName}
                  </p>
                </div>
                <StatusBadge label={b.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Assigned Learners" />
          <div className="divide-y divide-line">
            {myLearners.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">{l.name}</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {l.completedLessons}/{l.totalLessons} lessons • {l.phone}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setSkillModalLearnerId(l.id)}>
                  Rate Skills
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Complete Modal */}
      <Modal
        open={Boolean(completeModal)}
        onClose={() => setCompleteModal(null)}
        title="Complete Lesson & Attendance"
        subtitle={completeModal ? `${completeModal.learnerName} • Lesson #${completeModal.lessonNumber}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCompleteModal(null)}>
              Cancel
            </Button>
            <Button onClick={handleQuickComplete}>Confirm Complete</Button>
          </>
        }
      >
        <Textarea
          label="Quick session feedback"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Optional note for learner's digital logbook..."
        />
      </Modal>

      {/* Quick Skill Progress Modal */}
      <Modal
        open={Boolean(skillModalLearnerId)}
        onClose={() => setSkillModalLearnerId(null)}
        title="Update Skill Rating"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSkillModalLearnerId(null)}>
              Cancel
            </Button>
            <Button onClick={handleQuickSkill}>Save Skill</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Skill"
            value={skillName}
            onChange={(e) => setSkillName(e.target.value as SkillProgress['skill'])}
            options={[
              'Steering',
              'Braking',
              'Clutch',
              'Gear shifting',
              'Turning',
              'Reverse parking',
              'Hill start',
              'Traffic awareness',
              'Road signs',
            ].map((s) => ({ label: s, value: s }))}
          />
          <Select
            label="Rating"
            value={skillRating}
            onChange={(e) => setSkillRating(e.target.value as SkillProgress['rating'])}
            options={[
              { label: 'Needs Practice', value: 'Needs Practice' },
              { label: 'Improving', value: 'Improving' },
              { label: 'Competent', value: 'Competent' },
            ]}
          />
        </div>
      </Modal>

      {/* Report Breakdown Modal */}
      <Modal
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        title="Report Vehicle Breakdown"
        subtitle="Ensure vehicle is stopped in a safe location before submitting."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setBreakdownOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="breakdown-form" variant="danger">
              Submit Breakdown Alert
            </Button>
          </>
        }
      >
        <form id="breakdown-form" onSubmit={handleReportBreakdown} className="space-y-4">
          <Select
            label="Affected vehicle"
            value={breakdownVehicleId}
            onChange={(e) => setBreakdownVehicleId(e.target.value)}
            options={vehicles.map((v) => ({ label: `${v.name} (${v.registrationNumber})`, value: v.id }))}
          />
          <Textarea
            label="Issue description"
            required
            value={breakdownIssue}
            onChange={(e) => setBreakdownIssue(e.target.value)}
            placeholder="e.g., Flat front tyre or overheating warning..."
          />
        </form>
      </Modal>
    </div>
  );
}
