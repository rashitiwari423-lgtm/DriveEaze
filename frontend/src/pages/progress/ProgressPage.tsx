import { useState } from 'react';
import { Award, CheckCircle2, ClipboardList, MessageSquare, TrendingUp } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { SkillProgress } from '@/types/domain';
import { formatDate } from '@/utils/formatters';

export function ProgressPage() {
  const { user } = useAuth();
  const { learners, updateLearnerSkill } = useAppData();
  const { pushToast } = useToast();

  const initialLearnerId =
    user?.role === 'LEARNER' && user.learnerId ? user.learnerId : learners[0]?.id ?? '';
  const [selectedLearnerId, setSelectedLearnerId] = useState(initialLearnerId);

  const learner = learners.find((l) => l.id === selectedLearnerId) ?? learners[0];

  const [editingSkill, setEditingSkill] = useState<SkillProgress | null>(null);
  const [rating, setRating] = useState<SkillProgress['rating']>('Improving');
  const [score, setScore] = useState('75');
  const [note, setNote] = useState('');

  if (!learner) return null;

  const remainingLessons = Math.max(0, learner.totalLessons - learner.completedLessons);
  const canEditSkills = user?.role === 'OWNER' || user?.role === 'INSTRUCTOR';

  const openSkillEditor = (skill: SkillProgress) => {
    setEditingSkill(skill);
    setRating(skill.rating);
    setScore(String(skill.score));
    setNote(skill.instructorNote ?? '');
  };

  const handleSaveSkill = () => {
    if (!editingSkill) return;
    updateLearnerSkill(
      learner.id,
      editingSkill.skill,
      rating,
      Math.min(100, Math.max(0, Number(score) || 0)),
      note.trim() || undefined
    );
    pushToast({
      tone: 'success',
      title: 'Skill rating updated',
      description: `${editingSkill.skill} updated for ${learner.name}.`,
    });
    setEditingSkill(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learner Progress"
        subtitle="Track skill-by-skill competency across all 9 driving dimensions and mock RTO tests."
        actions={
          user?.role !== 'LEARNER' ? (
            <Select
              label="Learner"
              value={learner.id}
              onChange={(e) => setSelectedLearnerId(e.target.value)}
              containerClassName="w-60"
              options={learners.map((l) => ({
                label: `${l.name} (${l.courseName})`,
                value: l.id,
              }))}
            />
          ) : undefined
        }
      />

      {/* Top Progress Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <span className="text-xs font-medium text-ink-secondary">Completed Lessons</span>
          <p className="mt-1 font-display text-2xl font-bold text-status-success tabular-nums">
            {learner.completedLessons}{' '}
            <span className="text-sm font-normal text-ink-secondary">/ {learner.totalLessons}</span>
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-ink-secondary">Remaining Lessons</span>
          <p className="mt-1 font-display text-2xl font-bold text-ink-primary tabular-nums">
            {remainingLessons}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-secondary">Overall Progress</span>
            <span className="font-display text-lg font-bold text-brand-purple tabular-nums">
              {learner.progressPercent}%
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-pill bg-brand-cream">
            <div
              className="h-full rounded-pill bg-brand-purple transition-all"
              style={{ width: `${learner.progressPercent}%` }}
            />
          </div>
        </Card>
      </div>

      {/* 9 Driving Skills Grid */}
      <Card>
        <CardHeader
          title="Skill-wise Performance"
          subtitle={`Evaluated by ${learner.assignedInstructorName}`}
          action={<TrendingUp className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {learner.skills.map((skill) => (
            <div
              key={skill.skill}
              className="flex flex-col justify-between rounded-panel border border-line bg-brand-cream-soft/65 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-ink-primary">{skill.skill}</h3>
                  <StatusBadge label={skill.rating} />
                </div>

                <div className="mt-3 flex items-center gap-2.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-pill bg-brand-cream">
                    <div
                      className="h-full rounded-pill bg-brand-purple"
                      style={{ width: `${skill.score}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-ink-primary tabular-nums">{skill.score}%</span>
                </div>

                {skill.instructorNote && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-xs text-ink-secondary">
                    <MessageSquare className="h-3.5 w-3.5 mt-0.5 shrink-0 text-brand-purple" aria-hidden="true" />
                    <span>{skill.instructorNote}</span>
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-ink-muted">
                <span className="tabular-nums">Updated {formatDate(skill.lastUpdated)}</span>
                {canEditSkills && (
                  <button
                    type="button"
                    onClick={() => openSkillEditor(skill)}
                    className="font-semibold text-brand-purple hover:underline"
                  >
                    Rate skill
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Practice Test Scores */}
      <Card>
        <CardHeader
          title="Practice Test Scores"
          subtitle="Traffic signs and road-rules MCQ readiness checks"
          action={<Award className="h-4 w-4 text-brand-gold" aria-hidden="true" />}
        />
        {learner.practiceTests.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-secondary">
            No practice test attempts recorded yet for {learner.name}.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {learner.practiceTests.map((pt) => (
              <div key={pt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <ClipboardList className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink-primary">{pt.title}</p>
                    <p className="text-xs text-ink-secondary tabular-nums">
                      Attempted on {formatDate(pt.date)}
                      {pt.weakTopic ? ` • Focus area: ${pt.weakTopic}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display font-bold tabular-nums">
                    {pt.score} / {pt.totalQuestions}
                  </span>
                  <StatusBadge label={pt.passed ? 'Passed' : 'Needs Review'} tone={pt.passed ? 'success' : 'warning'} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(editingSkill)}
        onClose={() => setEditingSkill(null)}
        title={editingSkill ? `Assess: ${editingSkill.skill}` : ''}
        subtitle={learner.name}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingSkill(null)}>
              Cancel
            </Button>
            <Button leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />} onClick={handleSaveSkill}>
              Save Rating
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Competency rating"
            value={rating}
            onChange={(e) => setRating(e.target.value as SkillProgress['rating'])}
            options={[
              { label: 'Not Assessed', value: 'Not Assessed' },
              { label: 'Needs Practice', value: 'Needs Practice' },
              { label: 'Improving', value: 'Improving' },
              { label: 'Competent', value: 'Competent' },
            ]}
          />
          <Input
            label="Score (0–100)"
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
          <Input
            label="Instructor comment"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Observed strengths or practice cues..."
          />
        </div>
      </Modal>
    </div>
  );
}
