import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ClassLevel,
  StudyGroup,
  SubjectDifficulty,
  SubjectSyllabus,
  SyllabusUnit,
} from '../types/scheduler';

interface SyllabusManagerPanelProps {
  classLevel: ClassLevel;
  group: StudyGroup;
  academicYear: string;
  board: string;
  subjects: SubjectSyllabus[];
  fetchingOfficial: boolean;
  fetchError: string | null;
  onFetchOfficialSyllabus: () => Promise<void>;
  onLoadSampleReference: () => void;
  onUploadSubjectPdf: (subjectId: string, file: File) => Promise<void>;
  onUpdateSubject: (subjectId: string, patch: Partial<SubjectSyllabus>) => void;
  onAddCustomSubject: (name: string, difficulty: SubjectDifficulty) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function SyllabusManagerPanel({
  classLevel,
  group,
  academicYear,
  board,
  subjects,
  fetchingOfficial,
  fetchError,
  onFetchOfficialSyllabus,
  onLoadSampleReference,
  onUploadSubjectPdf,
  onUpdateSubject,
  onAddCustomSubject,
}: SyllabusManagerPanelProps) {
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [uploadingPdfId, setUploadingPdfId] = useState<string | null>(null);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectDiff, setNewSubjectDiff] = useState<SubjectDifficulty>('medium');

  const editingSubject = subjects.find((s) => s.id === editingSubjectId) ?? null;

  const handlePdfChange = async (subjectId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPdfId(subjectId);
    setPdfMessage(null);
    try {
      await onUploadSubjectPdf(subjectId, file);
      setPdfMessage(`Extracted syllabus chapters from "${file.name}".`);
    } catch (err) {
      setPdfMessage(
        err instanceof Error ? err.message : 'Could not extract chapters from uploaded PDF.'
      );
    } finally {
      setUploadingPdfId(null);
    }
  };

  const missingCount = subjects.filter(
    (s) => s.enabled && (s.verifiedStatus === 'unavailable' || s.units.length === 0)
  ).length;

  const allGroundSources = Array.from(
    new Map(
      subjects
        .flatMap((s) => s.sourceUrls)
        .map((u) => [u.url, u])
    ).values()
  );

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0A2259]">
            Official Punjab Board Syllabus ({classLevel} · {group})
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {board} · Session {academicYear} · Prioritizes PCTB, PECTAA, and BISE Lahore official records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {classLevel === '9th' && group === 'Science' && (
            <button
              type="button"
              onClick={onLoadSampleReference}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Load Sample 9th Reference
            </button>
          )}
          <button
            type="button"
            onClick={onFetchOfficialSyllabus}
            disabled={fetchingOfficial}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0A2259] text-white text-xs font-semibold rounded-lg hover:bg-[#102F78] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {fetchingOfficial ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Search className="w-4 h-4 shrink-0" />
            )}
            <span>
              {fetchingOfficial
                ? 'Searching PCTB / PECTAA / BISE Lahore...'
                : 'Fetch Official Syllabus'}
            </span>
          </button>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
          <div>
            <p className="font-semibold">Official Retrieval Notice</p>
            <p className="mt-0.5">{fetchError}</p>
            <p className="mt-1 text-slate-700">
              You can upload the official PCTB/PECTAA syllabus PDF on any subject below, or add verified chapters manually.
            </p>
          </div>
        </div>
      )}

      {pdfMessage && (
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
          {pdfMessage}
        </div>
      )}

      {missingCount > 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <p className="font-semibold">
              {missingCount} enabled subject(s) need verified official syllabus data
            </p>
            <p className="mt-0.5">
              Click <strong>Fetch Official Syllabus</strong> above, upload the official textbook/syllabus PDF per subject, or edit chapters manually. Missing syllabus data is never invented silently.
            </p>
          </div>
        </div>
      )}

      {/* Grounded Official Sources */}
      {allGroundSources.length > 0 && (
        <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
          <p className="text-xs font-semibold text-[#0A2259] mb-2">
            Verified Syllabus Sources & Official Portals
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {allGroundSources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#0A2259] hover:text-[#C8102E] underline underline-offset-2"
              >
                <span className="truncate max-w-[260px]">{src.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Subject List */}
      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
        {subjects.map((subj) => {
          const isReady = subj.verifiedStatus !== 'unavailable' && subj.units.length > 0;
          const isUploading = uploadingPdfId === subj.id;
          return (
            <div
              key={subj.id}
              className={`p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                subj.enabled ? 'bg-white' : 'bg-slate-50/70 opacity-75'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <input
                  id={`enable_${subj.id}`}
                  type="checkbox"
                  checked={subj.enabled}
                  aria-label={`Enable ${subj.subjectName}`}
                  onChange={(e) => onUpdateSubject(subj.id, { enabled: e.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0A2259] focus:ring-[#0A2259] cursor-pointer"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={`enable_${subj.id}`}
                      className="font-display text-sm font-bold text-slate-900 cursor-pointer"
                    >
                      {subj.subjectName}
                    </label>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="text-xs font-mono tabular-nums text-slate-700">
                      {subj.units.length} chapter(s)
                    </span>
                    <span className="text-xs text-slate-500">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        isReady ? 'text-emerald-700' : 'text-[#C8102E]'
                      }`}
                    >
                      {subj.verifiedStatus === 'grounded'
                        ? 'Verified PCTB / PECTAA'
                        : subj.verifiedStatus === 'pdf_extracted'
                          ? 'Extracted from PDF'
                          : subj.verifiedStatus === 'sample_reference'
                            ? 'Reference Sample'
                            : subj.verifiedStatus === 'manual'
                              ? 'Manual Syllabus'
                              : 'Official Syllabus Needed'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {subj.editionNote}
                    {subj.smartSyllabusApplied ? ' · Smart Syllabus Applied' : ''}
                    {subj.excludedSummary ? ` · Excluded: ${subj.excludedSummary}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label={`Difficulty for ${subj.subjectName}`}
                  value={subj.difficulty}
                  onChange={(e) =>
                    onUpdateSubject(subj.id, {
                      difficulty: e.target.value as SubjectDifficulty,
                    })
                  }
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
                >
                  <option value="high">Heavy STEM</option>
                  <option value="medium">Medium</option>
                  <option value="standard">Standard</option>
                </select>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0A2259] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0">
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <FileUp className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isUploading ? 'Parsing PDF...' : 'Upload PDF'}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    aria-label={`Upload official PDF for ${subj.subjectName}`}
                    className="sr-only"
                    onChange={(e) => handlePdfChange(subj.id, e)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setEditingSubjectId(subj.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  <span>Edit Chapters</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Subject Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newSubjectName.trim()) return;
          onAddCustomSubject(newSubjectName.trim(), newSubjectDiff);
          setNewSubjectName('');
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1"
      >
        <input
          type="text"
          value={newSubjectName}
          onChange={(e) => setNewSubjectName(e.target.value)}
          placeholder="Add elective / additional subject (e.g. Computer Science)"
          aria-label="New subject name"
          className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
        />
        <select
          value={newSubjectDiff}
          onChange={(e) => setNewSubjectDiff(e.target.value as SubjectDifficulty)}
          aria-label="New subject difficulty"
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
        >
          <option value="high">Heavy STEM</option>
          <option value="medium">Medium</option>
          <option value="standard">Standard</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>Add Subject</span>
        </button>
      </form>

      {/* Chapter Editor Modal */}
      {editingSubject && (
        <SubjectUnitEditorModal
          subject={editingSubject}
          onClose={() => setEditingSubjectId(null)}
          onSave={(updatedUnits, editionNote, excludedSummary, smartSyllabusApplied) => {
            onUpdateSubject(editingSubject.id, {
              units: updatedUnits,
              editionNote,
              excludedSummary,
              smartSyllabusApplied,
              verifiedStatus:
                editingSubject.verifiedStatus === 'unavailable'
                  ? 'manual'
                  : editingSubject.verifiedStatus,
              sourceLabel:
                editingSubject.verifiedStatus === 'unavailable'
                  ? 'Administrator Verified Manual Syllabus'
                  : editingSubject.sourceLabel,
              unavailableReason: undefined,
            });
            setEditingSubjectId(null);
          }}
        />
      )}
    </section>
  );
}

interface SubjectUnitEditorModalProps {
  subject: SubjectSyllabus;
  onClose: () => void;
  onSave: (
    units: SyllabusUnit[],
    editionNote: string,
    excludedSummary: string,
    smartSyllabusApplied: boolean
  ) => void;
}

function SubjectUnitEditorModal({ subject, onClose, onSave }: SubjectUnitEditorModalProps) {
  const [units, setUnits] = useState<SyllabusUnit[]>(() =>
    subject.units.map((u) => ({ ...u, topics: [...u.topics] }))
  );
  const [editionNote, setEditionNote] = useState(subject.editionNote);
  const [excludedSummary, setExcludedSummary] = useState(subject.excludedSummary);
  const [smartApplied, setSmartApplied] = useState(subject.smartSyllabusApplied);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);

  const addUnit = () => {
    setUnits((prev) => [
      ...prev,
      {
        id: `u_${Date.now()}_${prev.length}`,
        unitNumber: `Chapter ${prev.length + 1}`,
        title: '',
        topics: [],
        difficulty: subject.difficulty,
        estimatedWeight: 1,
      },
    ]);
  };

  const applyPastedChapters = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const parsed: SyllabusUnit[] = lines.map((line, idx) => {
      const colonIdx = line.indexOf(':');
      const dashIdx = line.indexOf('—') !== -1 ? line.indexOf('—') : line.indexOf(' - ');
      const unitNumber =
        colonIdx > 0 && colonIdx < 24
          ? line.slice(0, colonIdx).trim()
          : `Chapter ${units.length + idx + 1}`;
      const rest = colonIdx > 0 && colonIdx < 24 ? line.slice(colonIdx + 1).trim() : line;
      const title = dashIdx > 0 && rest.includes(line.slice(dashIdx, dashIdx + 1))
        ? rest.split(/—|\s-\s/)[0].trim()
        : rest;
      const topicsPart = rest.split(/—|\s-\s/).slice(1).join(', ').trim();
      const topics = topicsPart
        ? topicsPart.split(',').map((t) => t.trim()).filter(Boolean)
        : [];
      return {
        id: `u_paste_${Date.now()}_${idx}`,
        unitNumber,
        title: title || unitNumber,
        topics,
        difficulty: subject.difficulty,
        estimatedWeight: topics.length >= 4 ? 2 : 1,
      };
    });
    setUnits((prev) => [...prev, ...parsed]);
    setPasteText('');
    setShowPaste(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit chapters for ${subject.subjectName}`}
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-lg">
        <div className="px-5 py-4 bg-[#0A2259] text-white flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold">
              Edit Syllabus — {subject.subjectName}
            </h3>
            <p className="text-xs text-slate-200">
              Adjust chapter titles, topics, weights (for splitting), or excluded smart syllabus items
            </p>
          </div>
          <button
            type="button"
            aria-label="Close chapter editor"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Syllabus Edition / Source Note
              </label>
              <input
                type="text"
                value={editionNote}
                onChange={(e) => setEditionNote(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deleted / Excluded Portions (Smart Syllabus)
              </label>
              <input
                type="text"
                value={excludedSummary}
                onChange={(e) => setExcludedSummary(e.target.value)}
                placeholder="e.g. Ex 1.4 excluded per BISE notice"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={smartApplied}
              onChange={(e) => setSmartApplied(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0A2259]"
            />
            <span>Official Punjab Smart Syllabus / ALP applied</span>
          </label>

          <div className="space-y-2.5">
            {units.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-300 rounded-lg">
                No chapters added yet. Click &ldquo;Add Chapter&rdquo; below to enter verified syllabus chapters.
              </p>
            ) : (
              units.map((u, idx) => (
                <div
                  key={u.id}
                  className="p-3 border border-slate-200 rounded-lg bg-slate-50/60 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={u.unitNumber}
                    aria-label={`Chapter number row ${idx + 1}`}
                    onChange={(e) =>
                      setUnits((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, unitNumber: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Ch #"
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    value={u.title}
                    aria-label={`Chapter title row ${idx + 1}`}
                    onChange={(e) =>
                      setUnits((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Official chapter title"
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    value={u.topics.join(', ')}
                    aria-label={`Topics row ${idx + 1}`}
                    onChange={(e) =>
                      setUnits((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                topics: e.target.value
                                  .split(',')
                                  .map((t) => t.trim())
                                  .filter(Boolean),
                              }
                            : item
                        )
                      )
                    }
                    placeholder="Comma-separated topics"
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                  <select
                    aria-label={`Length weight row ${idx + 1}`}
                    value={u.estimatedWeight}
                    onChange={(e) =>
                      setUnits((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, estimatedWeight: Number(e.target.value) }
                            : item
                        )
                      )
                    }
                    className="sm:col-span-1 px-1.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value={1}>1x</option>
                    <option value={2}>2x</option>
                    <option value={3}>3x</option>
                  </select>
                  <button
                    type="button"
                    aria-label={`Remove ${u.unitNumber}`}
                    onClick={() => setUnits((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 p-1.5 text-[#C8102E] hover:bg-red-50 rounded-md flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addUnit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A2259] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Chapter</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPaste((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <span>{showPaste ? 'Hide Paste Box' : 'Paste Chapter List'}</span>
            </button>
          </div>

          {showPaste && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-[11px] text-slate-600">
                Paste one chapter per line (example: <span className="font-mono">Chapter 1: Real Numbers — Ex 1.1, Ex 1.2</span>):
              </p>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Chapter 1: Real Numbers — Rational, Irrational, Surds\nChapter 2: Logarithms — Scientific Notation, Laws'}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
              />
              <button
                type="button"
                onClick={applyPastedChapters}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-md cursor-pointer"
              >
                Import Pasted Chapters
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onSave(
                units.filter((u) => u.title.trim().length > 0),
                editionNote,
                excludedSummary,
                smartApplied
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-lg cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Save Syllabus Changes</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export { fileToBase64 };
