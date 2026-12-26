import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, MessageSquare } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Booking } from '@/types/domain';
import { formatDate } from '@/utils/formatters';

export function LessonsPage() {
  const { bookings, updateBookingStatus } = useAppData();
  const { pushToast } = useToast();

  const [tab, setTab] = useState('all');
  const [activeLesson, setActiveLesson] = useState<Booking | null>(null);
  const [feedback, setFeedback] = useState('');
  const [minutes, setMinutes] = useState('45');

  const filtered = useMemo(() => {
    if (tab === 'upcoming') return bookings.filter((b) => b.status === 'Scheduled' || b.status === 'In Progress');
    if (tab === 'completed') return bookings.filter((b) => b.status === 'Completed');
    if (tab === 'cancelled') return bookings.filter((b) => b.status === 'Cancelled' || b.status === 'Breakdown Interrupted');
    return bookings;
  }, [bookings, tab]);

  const handleComplete = () => {
    if (!activeLesson) return;
    updateBookingStatus(activeLesson.id, 'Completed', feedback.trim() || 'Lesson completed satisfactorily.', Number(minutes) || 45);
    pushToast({
      tone: 'success',
      title: 'Lesson marked completed',
      description: `1 practical credit consumed for ${activeLesson.learnerName} and logged to Digital Logbook.`,
    });
    setActiveLesson(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lesson Management"
        subtitle="Track attendance, instructor feedback, actual training minutes, and completions."
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All Lessons', count: bookings.length },
          {
            id: 'upcoming',
            label: 'Upcoming',
            count: bookings.filter((b) => b.status === 'Scheduled' || b.status === 'In Progress').length,
          },
          {
            id: 'completed',
            label: 'Completed',
            count: bookings.filter((b) => b.status === 'Completed').length,
          },
          {
            id: 'cancelled',
            label: 'Cancelled / Interrupted',
            count: bookings.filter((b) => b.status === 'Cancelled' || b.status === 'Breakdown Interrupted').length,
          },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No lessons in this view" description="Switch tabs or create a booking." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((lesson) => (
            <Card key={lesson.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-brand-purple tabular-nums">
                      Lesson #{lesson.lessonNumber} • {lesson.lessonType}
                    </span>
                    <h2 className="mt-0.5 font-display text-base font-bold text-ink-primary">
                      {lesson.learnerName}
                    </h2>
                    <p className="text-xs text-ink-secondary">{lesson.courseName}</p>
                  </div>
                  <StatusBadge label={lesson.status} />
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-ink-secondary">
                  <p className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatDate(lesson.date)} • {lesson.startTime}–{lesson.endTime}
                    {lesson.deliveredMinutes ? ` (${lesson.deliveredMinutes} min delivered)` : ''}
                  </p>
                  <p>
                    Instructor: <strong className="text-ink-primary">{lesson.instructorName}</strong> • Vehicle:{' '}
                    <strong className="text-ink-primary">{lesson.vehicleName}</strong>
                  </p>
                  {lesson.instructorFeedback && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-control bg-brand-cream-soft p-2.5 text-ink-primary">
                      <MessageSquare className="h-3.5 w-3.5 mt-0.5 shrink-0 text-brand-purple" aria-hidden="true" />
                      <span>{lesson.instructorFeedback}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                <span className="text-xs text-ink-secondary">
                  Attendance: <strong className="text-ink-primary">{lesson.attendance ?? 'Pending'}</strong>
                </span>
                <Button
                  size="sm"
                  variant={lesson.status === 'Scheduled' ? 'primary' : 'outline'}
                  leftIcon={<ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => {
                    setActiveLesson(lesson);
                    setFeedback(lesson.instructorFeedback ?? '');
                    setMinutes(String(lesson.deliveredMinutes ?? 45));
                  }}
                >
                  {lesson.status === 'Scheduled' ? 'Complete & Feedback' : 'View / Update'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(activeLesson)}
        onClose={() => setActiveLesson(null)}
        title={activeLesson ? `Lesson #${activeLesson.lessonNumber} — ${activeLesson.learnerName}` : ''}
        subtitle={activeLesson ? `${activeLesson.instructorName} • ${activeLesson.vehicleName}` : undefined}
        footer={
          activeLesson && (
            <>
              <Button variant="outline" onClick={() => setActiveLesson(null)}>
                Close
              </Button>
              {activeLesson.status !== 'Completed' && (
                <Button
                  variant="primary"
                  leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={handleComplete}
                >
                  Mark Lesson Completed
                </Button>
              )}
            </>
          )
        }
      >
        {activeLesson && (
          <div className="space-y-4">
            <div className="rounded-panel border border-line bg-brand-cream-soft p-3 text-xs">
              Attendance is marked <strong>Present</strong> and 1 practical credit is converted upon completion.
            </div>
            <Input
              label="Actual training minutes delivered"
              type="number"
              min={15}
              max={90}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
            <Textarea
              label="Instructor feedback & next recommended focus"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="e.g., Clutch control improved at signals; practice hill start next."
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
