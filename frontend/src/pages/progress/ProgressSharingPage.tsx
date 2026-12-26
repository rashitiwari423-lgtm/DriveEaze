import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, ExternalLink, RefreshCw, Share2, ShieldOff, ShieldCheck } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/utils/formatters';

export function ProgressSharingPage() {
  const { user } = useAuth();
  const { learners, shareLinks, generateShareLink, toggleShareLink, regenerateShareLink } = useAppData();
  const { pushToast } = useToast();

  const defaultLearnerId =
    user?.role === 'LEARNER' && user.learnerId ? user.learnerId : learners[0]?.id ?? '';
  const [learnerId, setLearnerId] = useState(defaultLearnerId);
  const [expiryDays, setExpiryDays] = useState('7');
  const [includeSkills, setIncludeSkills] = useState(true);
  const [includeTests, setIncludeTests] = useState(true);

  const visibleLinks =
    user?.role === 'LEARNER' && user.learnerId
      ? shareLinks.filter((s) => s.learnerId === user.learnerId)
      : shareLinks;

  const handleGenerate = () => {
    const link = generateShareLink(learnerId, Number(expiryDays), includeSkills, includeTests);
    pushToast({
      tone: 'success',
      title: 'Progress link generated',
      description: `Read-only token valid until ${formatDate(link.expiresAt)}.`,
    });
  };

  const handleCopy = async (token: string) => {
    const url = `${window.location.origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast({ tone: 'success', title: 'Link copied', description: 'Share URL copied to clipboard.' });
    } catch {
      pushToast({ tone: 'info', title: 'Share URL', description: url });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Sharing"
        subtitle="Create revocable, privacy-safe progress links for parents or sponsors without exposing sensitive identity or fee details."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="Generate Share Link"
            subtitle="Opaque token with automatic expiry"
            action={<Share2 className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
          />
          <div className="space-y-4">
            {user?.role !== 'LEARNER' && (
              <Select
                label="Learner"
                value={learnerId}
                onChange={(e) => setLearnerId(e.target.value)}
                options={learners.map((l) => ({ label: `${l.name} (${l.courseName})`, value: l.id }))}
              />
            )}
            <Select
              label="Link expiry"
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              options={[
                { label: '7 days (Recommended)', value: '7' },
                { label: '14 days', value: '14' },
                { label: '30 days', value: '30' },
              ]}
            />
            <fieldset className="space-y-2 rounded-panel border border-line bg-brand-cream-soft/70 p-3.5 text-xs">
              <legend className="px-1 font-semibold text-ink-primary">Shared Summary Scope</legend>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeSkills}
                  onChange={(e) => setIncludeSkills(e.target.checked)}
                  className="h-4 w-4 accent-brand-purple"
                />
                <span>Include skill competency ratings</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeTests}
                  onChange={(e) => setIncludeTests(e.target.checked)}
                  className="h-4 w-4 accent-brand-purple"
                />
                <span>Include practice test summary</span>
              </label>
            </fieldset>

            <div className="rounded-control border border-status-success/30 bg-status-success-bg/50 p-3 text-xs text-ink-primary flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-status-success mt-0.5" aria-hidden="true" />
              <span>
                Phone numbers, pickup address, Aadhaar/ID documents, licence numbers, and invoices are
                never exposed on public links.
              </span>
            </div>

            <Button className="w-full" onClick={handleGenerate}>
              Generate Shareable Link
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="Active & Revoked Links" subtitle="Revoke or regenerate tokens anytime" />
          <div className="space-y-3">
            {visibleLinks.map((item) => (
              <div
                key={item.id}
                className="rounded-panel border border-line bg-brand-cream-soft/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-ink-primary">
                      {item.learnerName} — {item.courseName}
                    </h3>
                    <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                      Expires {formatDate(item.expiresAt)} • {item.viewCount} view(s)
                    </p>
                  </div>
                  <StatusBadge label={item.active ? 'Active' : 'Disabled'} tone={item.active ? 'success' : 'danger'} />
                </div>

                <div className="rounded-control border border-line bg-brand-surface px-3 py-2 text-xs font-mono text-ink-secondary truncate">
                  /share/{item.token}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => handleCopy(item.token)}
                  >
                    Copy Link
                  </Button>
                  <Link to={`/share/${item.token}`}>
                    <Button size="sm" variant="outline" leftIcon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}>
                      Preview Public Page
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => {
                      regenerateShareLink(item.id);
                      pushToast({ tone: 'success', title: 'Token regenerated', description: 'Old link invalidated.' });
                    }}
                  >
                    Regenerate
                  </Button>
                  <Button
                    size="sm"
                    variant={item.active ? 'danger' : 'secondary'}
                    leftIcon={<ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => {
                      toggleShareLink(item.id, !item.active);
                      pushToast({
                        tone: 'info',
                        title: item.active ? 'Link disabled' : 'Link re-enabled',
                      });
                    }}
                  >
                    {item.active ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
