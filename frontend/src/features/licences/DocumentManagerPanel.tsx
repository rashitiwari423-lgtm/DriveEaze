import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  Modal,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { Learner, LearnerDocument, LearnerDocumentCategory } from '../../types';
import {
  DOCUMENT_CATEGORIES,
  formatShortDate,
  getDocumentStatusTone,
  maskSensitiveIdentifier,
} from '../../utils/domain';
import { formatFileSize, readFileAsPreviewDataUrl } from './licenceShared';

interface DocumentManagerPanelProps {
  /** If supplied, scopes documents to a single learner (e.g., Learner Profile tab). */
  learnerId?: string;
  /** Accessible learners passed from RBAC scoping. */
  learners: Learner[];
  /** Whether current role can verify, reject, or delete documents. */
  canManage: boolean;
  /** Whether sensitive document filenames/IDs can be revealed unmasked. */
  canRevealSensitive: boolean;
}

interface FlatDocEntry {
  learner: Learner;
  doc: LearnerDocument;
}

export const DocumentManagerPanel: React.FC<DocumentManagerPanelProps> = ({
  learnerId,
  learners,
  canManage,
  canRevealSensitive,
}) => {
  const { addLearnerDocument, verifyLearnerDocument, deleteLearnerDocument, pushToast } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Upload state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLearnerId, setUploadLearnerId] = useState(learnerId || learners[0]?.id || '');
  const [uploadCategory, setUploadCategory] = useState<LearnerDocumentCategory>('Identity Proof');
  const [uploadName, setUploadName] = useState('');
  const [uploadExpiry, setUploadExpiry] = useState('');
  const [uploadSensitive, setUploadSensitive] = useState(true);
  const [uploadRemarks, setUploadRemarks] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preview state
  const [previewEntry, setPreviewEntry] = useState<FlatDocEntry | null>(null);

  // Verification modal state
  const [verifyEntry, setVerifyEntry] = useState<FlatDocEntry | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<LearnerDocument['status']>('Verified');
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [verifyError, setVerifyError] = useState('');

  const scopedLearners = useMemo(
    () => (learnerId ? learners.filter((l) => l.id === learnerId) : learners),
    [learners, learnerId],
  );

  const flatDocs = useMemo<FlatDocEntry[]>(() => {
    const rows: FlatDocEntry[] = [];
    for (const learner of scopedLearners) {
      for (const doc of learner.documents) {
        if (categoryFilter !== 'All' && doc.type !== categoryFilter) continue;
        if (statusFilter !== 'All' && doc.status !== statusFilter) continue;
        if (
          search.trim() &&
          !`${doc.name} ${doc.type} ${learner.name}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
        ) {
          continue;
        }
        rows.push({ learner, doc });
      }
    }
    return rows;
  }, [scopedLearners, categoryFilter, statusFilter, search]);

  const handleOpenUpload = () => {
    setUploadLearnerId(learnerId || scopedLearners[0]?.id || '');
    setUploadCategory('Identity Proof');
    setUploadName('');
    setUploadExpiry('');
    setUploadSensitive(true);
    setUploadRemarks('');
    setSelectedFile(null);
    setUploadOpen(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadLearnerId) return;
    const fileName = uploadName.trim() || selectedFile?.name || `${uploadCategory}.pdf`;
    const previewDataUrl = selectedFile ? await readFileAsPreviewDataUrl(selectedFile) : undefined;
    addLearnerDocument(uploadLearnerId, {
      name: fileName,
      type: uploadCategory,
      status: 'Pending',
      fileSize: selectedFile ? formatFileSize(selectedFile.size) : 'Local draft',
      expiryDate: uploadExpiry || undefined,
      remarks: uploadRemarks.trim() || undefined,
      isSensitive: uploadSensitive,
      isLocalMockUpload: true,
      mimeType: selectedFile?.type || 'application/pdf',
      previewDataUrl,
    });
    pushToast({
      title: 'Document saved locally (mock upload)',
      description: 'Stored in browser session only — not uploaded to a remote server.',
      tone: 'info',
    });
    setUploadOpen(false);
  };

  const handleDownload = (entry: FlatDocEntry) => {
    if (entry.doc.previewDataUrl) {
      const link = document.createElement('a');
      link.href = entry.doc.previewDataUrl;
      link.download = entry.doc.name;
      link.click();
      return;
    }
    const blob = new Blob(
      [
        `FirstGear Local Mock Document Record\nDocument: ${entry.doc.name}\nCategory: ${entry.doc.type}\nLearner: ${entry.learner.name}\nStatus: ${entry.doc.status}\nUploaded: ${entry.doc.uploadedAt}\nNote: This is a frontend placeholder record; no file is stored on a remote server.`,
      ],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${entry.doc.name.replace(/\.[^.]+$/, '')}-record.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openVerifyModal = (entry: FlatDocEntry, initial: LearnerDocument['status']) => {
    setVerifyEntry(entry);
    setVerifyStatus(initial);
    setVerifyRemarks(entry.doc.remarks ?? '');
    setVerifyError('');
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyEntry) return;
    const res = verifyLearnerDocument(
      verifyEntry.learner.id,
      verifyEntry.doc.id,
      verifyStatus,
      verifyRemarks,
    );
    if (!res.ok) {
      setVerifyError(res.error ?? 'Could not update verification status.');
      return;
    }
    setVerifyEntry(null);
  };

  const toggleReveal = (docId: string) => {
    setRevealedIds((prev) => ({ ...prev, [docId]: !prev[docId] }));
  };

  return (
    <div className="space-y-4">
      {/* Honest local mock upload notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7C983] bg-[#FCECD2]/60 px-4 py-2.5 text-xs text-[#8F5B0F]">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Frontend Preview Mode:</strong> Uploaded files are stored locally in browser memory as mock records and are <strong>not</strong> securely transmitted or stored on a backend server.
          </span>
        </div>
        {canManage && scopedLearners.length > 0 && (
          <Button variant="primary" size="sm" onClick={handleOpenUpload}>
            <Upload className="h-3.5 w-3.5" />
            Upload Document
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-3">
        <InputField
          label="Search Documents"
          placeholder="Document, category, or learner..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <SelectField
          label="Category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          options={[
            { label: 'All Categories', value: 'All' },
            ...DOCUMENT_CATEGORIES.map((cat) => ({ label: cat, value: cat })),
          ]}
        />
        <SelectField
          label="Verification Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { label: 'All Statuses', value: 'All' },
            { label: 'Pending', value: 'Pending' },
            { label: 'Verified', value: 'Verified' },
            { label: 'Rejected', value: 'Rejected' },
            { label: 'Expired', value: 'Expired' },
          ]}
        />
      </div>

      {flatDocs.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No matching documents"
            description="Adjust filters or upload a local document record for verification."
            action={
              canManage && scopedLearners.length > 0 ? (
                <Button variant="primary" size="sm" onClick={handleOpenUpload}>
                  Upload Document
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[11px] font-semibold uppercase tracking-wide text-[#7D7784]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  {!learnerId && <th className="px-4 py-3">Learner</th>}
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Uploaded / Expiry</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE3]">
                {flatDocs.map(({ learner, doc }) => {
                  const isRevealed = Boolean(revealedIds[doc.id]);
                  const showMask = doc.isSensitive && !canRevealSensitive && !isRevealed;
                  const displayName = showMask ? maskSensitiveIdentifier(doc.name, false) : doc.name;
                  return (
                    <tr key={`${learner.id}-${doc.id}`} className="hover:bg-[#FAF7ED]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDE6F5] text-[#49365F]">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#29242F]">{displayName}</span>
                              {doc.isSensitive && (
                                <span
                                  className="inline-flex items-center gap-0.5 rounded bg-[#F3EFE6] px-1.5 py-0.5 text-[10px] font-medium text-[#5B5560]"
                                  title="Sensitive identity document"
                                >
                                  <Lock className="h-2.5 w-2.5" />
                                  Sensitive
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#7D7784]">
                              {doc.fileSize}
                              {doc.isLocalMockUpload ? ' · Local mock upload' : ''}
                            </p>
                            {doc.remarks && (
                              <p className="mt-0.5 text-[11px] text-[#5B5560]">{doc.remarks}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      {!learnerId && (
                        <td className="px-4 py-3 text-xs font-medium text-[#29242F]">
                          {learner.name}
                          <span className="block text-[11px] font-normal text-[#7D7784]">
                            {learner.learnerCode}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs text-[#5B5560]">{doc.type}</td>
                      <td className="px-4 py-3 text-xs text-[#5B5560]">
                        <p>{formatShortDate(doc.uploadedAt)}</p>
                        {doc.expiryDate && (
                          <p className="text-[11px] text-[#7D7784]">
                            Exp: {formatShortDate(doc.expiryDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel label={doc.status} tone={getDocumentStatusTone(doc.status)} />
                        {doc.verifiedBy && (
                          <p className="mt-0.5 text-[11px] text-[#7D7784]">
                            {doc.verifiedBy}
                            {doc.verifiedAt ? ` · ${formatShortDate(doc.verifiedAt)}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {doc.isSensitive && !canRevealSensitive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title={isRevealed ? 'Mask filename' : 'Reveal own document'}
                              onClick={() => toggleReveal(doc.id)}
                            >
                              {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Preview"
                            onClick={() => setPreviewEntry({ learner, doc })}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Download"
                            onClick={() => handleDownload({ learner, doc })}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Verify / Review"
                                onClick={() => openVerifyModal({ learner, doc }, 'Verified')}
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-[#22664E]" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Delete"
                                onClick={() => deleteLearnerDocument(learner.id, doc.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document (Local Mock Storage)"
        subtitle="Attach a file for frontend preview and verification workflow testing. No data leaves your browser."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {!learnerId && (
            <SelectField
              label="Learner *"
              value={uploadLearnerId}
              onChange={(e) => setUploadLearnerId(e.target.value)}
              options={scopedLearners.map((l) => ({
                label: `${l.name} (${l.learnerCode ?? l.id})`,
                value: l.id,
              }))}
              required
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Document Category *"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as LearnerDocumentCategory)}
              options={DOCUMENT_CATEGORIES.map((cat) => ({ label: cat, value: cat }))}
            />
            <InputField
              label="Expiry Date (Optional)"
              type="date"
              value={uploadExpiry}
              onChange={(e) => setUploadExpiry(e.target.value)}
            />
          </div>
          <InputField
            label="Document Title *"
            value={uploadName}
            onChange={(e) => setUploadName(e.target.value)}
            placeholder="e.g., Aadhaar Card Front.pdf"
          />
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#29242F]">
              Choose File (Optional Local Preview, max 2 MB)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setSelectedFile(file);
                if (file && !uploadName.trim()) setUploadName(file.name);
              }}
              className="block w-full rounded-xl border border-[#EAE5DC] bg-white px-3 py-2 text-xs text-[#29242F] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EDE6F5] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#49365F]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#5B5560]">
            <input
              type="checkbox"
              checked={uploadSensitive}
              onChange={(e) => setUploadSensitive(e.target.checked)}
              className="accent-[#49365F]"
            />
            Mark as sensitive identity document (masked for unauthorized views)
          </label>
          <TextareaField
            label="Remarks"
            rows={2}
            value={uploadRemarks}
            onChange={(e) => setUploadRemarks(e.target.value)}
            placeholder="Optional notes for the verifying officer..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Local Record
            </Button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewEntry)}
        onClose={() => setPreviewEntry(null)}
        title={previewEntry?.doc.name ?? 'Document Preview'}
        subtitle={
          previewEntry
            ? `${previewEntry.learner.name} · ${previewEntry.doc.type} · ${previewEntry.doc.fileSize}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {previewEntry && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3.5 py-2.5 text-xs">
              <StatusLabel
                label={previewEntry.doc.status}
                tone={getDocumentStatusTone(previewEntry.doc.status)}
              />
              <span className="text-[#5B5560]">
                Uploaded {formatShortDate(previewEntry.doc.uploadedAt)}
                {previewEntry.doc.expiryDate
                  ? ` · Expires ${formatShortDate(previewEntry.doc.expiryDate)}`
                  : ''}
              </span>
            </div>

            {previewEntry.doc.previewDataUrl && previewEntry.doc.mimeType?.startsWith('image/') ? (
              <img
                src={previewEntry.doc.previewDataUrl}
                alt={previewEntry.doc.name}
                className="max-h-[420px] w-full rounded-xl border border-[#EAE5DC] object-contain bg-[#FAF7ED]"
              />
            ) : (
              <div className="rounded-xl border border-dashed border-[#D7CFC1] bg-[#FAF7ED] p-8 text-center">
                <FileText className="mx-auto h-10 w-10 text-[#49365F]" />
                <p className="mt-2 text-sm font-semibold text-[#29242F]">
                  {previewEntry.doc.name}
                </p>
                <p className="mt-1 text-xs text-[#7D7784]">
                  {previewEntry.doc.isLocalMockUpload
                    ? 'Local mock upload placeholder — no remote file preview is stored on a server.'
                    : 'Seeded demo document metadata. Click Download to export the verification summary record.'}
                </p>
              </div>
            )}

            {previewEntry.doc.remarks && (
              <div className="rounded-xl border border-[#EAE5DC] p-3 text-xs text-[#5B5560]">
                <strong className="text-[#29242F]">Remarks: </strong>
                {previewEntry.doc.remarks}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => handleDownload(previewEntry)}>
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
              <Button variant="primary" onClick={() => setPreviewEntry(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Verification Modal */}
      <Modal
        open={Boolean(verifyEntry)}
        onClose={() => setVerifyEntry(null)}
        title="Verify Document"
        subtitle={
          verifyEntry ? `${verifyEntry.doc.name} — ${verifyEntry.learner.name}` : undefined
        }
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          {verifyError && (
            <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
              {verifyError}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {(['Verified', 'Pending', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setVerifyStatus(st)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  verifyStatus === st
                    ? st === 'Verified'
                      ? 'border-[#3D9877] bg-[#DFF2EB] text-[#22664E]'
                      : st === 'Rejected'
                        ? 'border-[#D66B65] bg-[#FAE2E0] text-[#9C3B36]'
                        : 'border-[#E7A943] bg-[#FCECD2] text-[#8F5B0F]'
                    : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
                }`}
              >
                {st === 'Verified' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {st === 'Rejected' && <XCircle className="h-3.5 w-3.5" />}
                {st}
              </button>
            ))}
          </div>
          <TextareaField
            label={verifyStatus === 'Rejected' ? 'Rejection Remarks *' : 'Verification Remarks'}
            rows={3}
            value={verifyRemarks}
            onChange={(e) => setVerifyRemarks(e.target.value)}
            placeholder={
              verifyStatus === 'Rejected'
                ? 'Explain clearly why this document was rejected...'
                : 'Optional note about document clarity or matching ID details...'
            }
            required={verifyStatus === 'Rejected'}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setVerifyEntry(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
