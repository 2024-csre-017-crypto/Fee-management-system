import React, { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type {
  ClassLevel,
  GeneratedClassSchedule,
  SavedScheduleBatch,
  SchedulerConfig,
  StudyGroup,
  SubjectDifficulty,
  SubjectSyllabus,
  SyllabusUnit,
  UploadedExcelTemplate,
  ValidationMessage,
} from '../types/scheduler';
import {
  buildEmptySubjectsForClassGroup,
  buildSampleReferenceSyllabus,
  MONARCH_BRAND,
} from '../utils/punjabBoardCatalog';
import {
  generateClassSchedule,
  validateScheduleInputs,
} from '../utils/schedulerEngine';
import { SavedSchedulesPanel } from './SavedSchedulesPanel';
import { SchedulePreviewEditor } from './SchedulePreviewEditor';
import { ScheduleSettingsForm } from './ScheduleSettingsForm';
import { SyllabusManagerPanel, fileToBase64 } from './SyllabusManagerPanel';
import { TemplateUploadCard } from './TemplateUploadCard';

type SchedulerSubTab = 'builder' | 'syllabus' | 'preview' | 'saved';

const STORAGE_KEYS = {
  config: 'monarch_scheduler_config_v1',
  syllabi: 'monarch_scheduler_syllabi_v1',
  savedBatches: 'monarch_scheduler_batches_v1',
  template: 'monarch_scheduler_template_v1',
};

const DEFAULT_CONFIG: SchedulerConfig = {
  selectedClasses: ['9th'],
  activeClass: '9th',
  groupByClass: {
    '9th': 'Science',
    '10th': 'Science',
    '11th': 'Pre-Medical',
    '12th': 'Pre-Engineering',
  },
  academicYear: '2026-2027',
  board: 'BISE Lahore',
  dateMode: 'end_date',
  startDate: '2026-12-10',
  endDate: '2027-02-28',
  totalDays: 80,
  totalTests: 10,
  frequencyMode: 'weekly',
  intervalDays: 7,
  customWeekdays: [1, 3, 5],
  sundayHoliday: true,
  customHolidays: [],
  subjectsPerDay: 6,
  allowMultipleSubjectsPerDate: true,
  includeRevisionTests: false,
  revisionTestCount: 1,
  includeFinalFullSyllabusTest: false,
  avoidHeavySubjectClustering: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function TestSchedulerView() {
  const { mode, firebaseUser, settings } = useAcademy();
  const [subTab, setSubTab] = useState<SchedulerSubTab>('builder');
  const [config, setConfig] = useState<SchedulerConfig>(() =>
    readStorage<SchedulerConfig>(STORAGE_KEYS.config, DEFAULT_CONFIG)
  );
  const [syllabiByKey, setSyllabiByKey] = useState<Record<string, SubjectSyllabus[]>>(() =>
    readStorage<Record<string, SubjectSyllabus[]>>(STORAGE_KEYS.syllabi, {})
  );
  const [uploadedTemplate, setUploadedTemplate] = useState<UploadedExcelTemplate | null>(() =>
    readStorage<UploadedExcelTemplate | null>(STORAGE_KEYS.template, null)
  );
  const [savedBatches, setSavedBatches] = useState<SavedScheduleBatch[]>(() =>
    readStorage<SavedScheduleBatch[]>(STORAGE_KEYS.savedBatches, [])
  );

  const [generatedSchedules, setGeneratedSchedules] = useState<GeneratedClassSchedule[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationMessage[]>([]);
  const [fetchingOfficial, setFetchingOfficial] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.config, config);
  }, [config]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.syllabi, syllabiByKey);
  }, [syllabiByKey]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.savedBatches, savedBatches);
  }, [savedBatches]);

  useEffect(() => {
    if (uploadedTemplate) {
      writeStorage(STORAGE_KEYS.template, uploadedTemplate);
    } else {
      localStorage.removeItem(STORAGE_KEYS.template);
    }
  }, [uploadedTemplate]);

  const activeGroup: StudyGroup = config.groupByClass[config.activeClass];
  const activeKey = `${config.activeClass}_${activeGroup}_${config.academicYear}`;

  const getSubjectsFor = (cls: ClassLevel): SubjectSyllabus[] => {
    const grp = config.groupByClass[cls];
    const key = `${cls}_${grp}_${config.academicYear}`;
    if (syllabiByKey[key]) return syllabiByKey[key];
    return buildEmptySubjectsForClassGroup(cls, grp, config.academicYear);
  };

  const activeSubjects = getSubjectsFor(config.activeClass);

  const setSubjectsForKey = (key: string, next: SubjectSyllabus[]) => {
    setSyllabiByKey((prev) => ({
      ...prev,
      [key]: next,
    }));
  };

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (mode === 'sandbox') {
      headers['x-monarch-mode'] = 'sandbox';
    } else if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const handleFetchOfficialSyllabus = async () => {
    setFetchingOfficial(true);
    setFetchError(null);
    setStatusNotice(null);
    try {
      const enabledNames = activeSubjects.filter((s) => s.enabled).map((s) => s.subjectName);
      if (enabledNames.length === 0) {
        setFetchError('Enable at least one subject before fetching the official syllabus.');
        return;
      }

      const headers = await buildAuthHeaders();
      const res = await fetch('/api/syllabus/retrieve', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          classLevel: config.activeClass,
          group: activeGroup,
          academicYear: config.academicYear,
          board: config.board,
          subjectNames: enabledNames,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Failed to retrieve official Punjab Board syllabus.');
      }

      const returnedList = Array.isArray(payload.subjects) ? payload.subjects : [];
      const groundingSources = Array.isArray(payload.groundingSources)
        ? payload.groundingSources
        : [];

      const updated = activeSubjects.map((existing) => {
        const match = returnedList.find(
          (item: { subjectName?: string }) =>
            item?.subjectName?.toLowerCase().trim() === existing.subjectName.toLowerCase().trim()
        );
        if (!match) return existing;

        const parsedUnits: SyllabusUnit[] = Array.isArray(match.units)
          ? match.units
              .filter((u: { title?: string }) => u && typeof u.title === 'string' && u.title.trim())
              .map(
                (
                  u: {
                    unitNumber?: string;
                    title: string;
                    topics?: string[];
                    practicals?: string[];
                    excludedPortions?: string[];
                    estimatedWeight?: number;
                  },
                  idx: number
                ) => ({
                  id: `g_${existing.id}_${idx}`,
                  unitNumber: u.unitNumber || `Chapter ${idx + 1}`,
                  title: u.title.trim(),
                  topics: Array.isArray(u.topics) ? u.topics : [],
                  practicals: Array.isArray(u.practicals) ? u.practicals : [],
                  excludedPortions: Array.isArray(u.excludedPortions) ? u.excludedPortions : [],
                  difficulty: existing.difficulty,
                  estimatedWeight:
                    typeof u.estimatedWeight === 'number' && u.estimatedWeight >= 1
                      ? u.estimatedWeight
                      : 1,
                })
              )
          : [];

        const isGrounded = match.verifiedStatus === 'grounded' && parsedUnits.length > 0;
        return {
          ...existing,
          units: parsedUnits,
          verifiedStatus: isGrounded ? ('grounded' as const) : ('unavailable' as const),
          sourceLabel:
            match.sourceLabel ||
            (isGrounded ? 'PCTB / PECTAA / BISE Lahore Official' : 'Official syllabus unavailable'),
          sourceUrls: isGrounded ? groundingSources : [],
          editionNote:
            match.editionNote ||
            (isGrounded
              ? `Verified ${config.academicYear} Edition`
              : 'Official edition could not be verified — please upload PDF'),
          smartSyllabusApplied: Boolean(match.smartSyllabusApplied),
          excludedSummary: match.excludedSummary || '',
          unavailableReason: isGrounded
            ? undefined
            : match.unavailableReason || 'Official syllabus not confirmed from PCTB/PECTAA search.',
        };
      });

      setSubjectsForKey(activeKey, updated);
      setStatusNotice(
        `Retrieved official syllabus metadata for Class ${config.activeClass} (${activeGroup}). Review chapter coverage below.`
      );
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'Unable to contact syllabus retrieval service.'
      );
    } finally {
      setFetchingOfficial(false);
    }
  };

  const handleLoadSampleReference = () => {
    const sample = buildSampleReferenceSyllabus(
      config.activeClass,
      activeGroup,
      config.academicYear
    );
    setSubjectsForKey(activeKey, sample);
    setFetchError(null);
    setValidationErrors([]);
    setStatusNotice(`Loaded local Class 9th Science PCTB reference syllabus for scheduling tests.`);
  };

  const handleUploadSubjectPdf = async (subjectId: string, file: File) => {
    const target = activeSubjects.find((s) => s.id === subjectId);
    if (!target) return;

    const base64 = await fileToBase64(file);
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/syllabus/parse-pdf', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        pdfBase64: base64,
        fileName: file.name,
        classLevel: config.activeClass,
        group: activeGroup,
        subjectName: target.subjectName,
        academicYear: config.academicYear,
      }),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload?.error || 'Failed to extract chapters from uploaded PDF.');
    }

    const extractedUnits: SyllabusUnit[] = Array.isArray(payload.units)
      ? payload.units.map(
          (
            u: {
              unitNumber?: string;
              title?: string;
              topics?: string[];
              practicals?: string[];
              excludedPortions?: string[];
              estimatedWeight?: number;
            },
            idx: number
          ) => ({
            id: `pdf_${subjectId}_${idx}`,
            unitNumber: u.unitNumber || `Chapter ${idx + 1}`,
            title: u.title || `Unit ${idx + 1}`,
            topics: Array.isArray(u.topics) ? u.topics : [],
            practicals: Array.isArray(u.practicals) ? u.practicals : [],
            excludedPortions: Array.isArray(u.excludedPortions) ? u.excludedPortions : [],
            difficulty: target.difficulty,
            estimatedWeight:
              typeof u.estimatedWeight === 'number' && u.estimatedWeight >= 1
                ? u.estimatedWeight
                : 1,
          })
        )
      : [];

    if (extractedUnits.length === 0) {
      throw new Error(
        `No chapters could be read from "${file.name}". Please ensure it contains selectable text or a clear index.`
      );
    }

    const next = activeSubjects.map((s) =>
      s.id === subjectId
        ? {
            ...s,
            units: extractedUnits,
            verifiedStatus: 'pdf_extracted' as const,
            sourceLabel: `Uploaded PDF: ${file.name}`,
            editionNote: payload.editionNote || `Extracted from ${file.name}`,
            smartSyllabusApplied: Boolean(payload.smartSyllabusApplied),
            excludedSummary: payload.excludedSummary || '',
            unavailableReason: undefined,
          }
        : s
    );
    setSubjectsForKey(activeKey, next);
  };

  const handleUpdateSubject = (subjectId: string, patch: Partial<SubjectSyllabus>) => {
    const next = activeSubjects.map((s) => (s.id === subjectId ? { ...s, ...patch } : s));
    setSubjectsForKey(activeKey, next);
  };

  const handleAddCustomSubject = (name: string, difficulty: SubjectDifficulty) => {
    const next: SubjectSyllabus[] = [
      ...activeSubjects,
      {
        id: `custom_${Date.now()}`,
        subjectName: name,
        enabled: true,
        difficulty,
        units: [],
        sourceLabel: 'Custom Subject',
        sourceUrls: [],
        academicYear: config.academicYear,
        editionNote: 'Upload PDF or click "Edit Chapters" to enter chapters',
        smartSyllabusApplied: false,
        excludedSummary: '',
        verifiedStatus: 'unavailable',
      },
    ];
    setSubjectsForKey(activeKey, next);
  };

  const handleGenerateSchedule = () => {
    const allErrors: ValidationMessage[] = [];
    const results: GeneratedClassSchedule[] = [];

    for (const cls of config.selectedClasses) {
      const grp = config.groupByClass[cls];
      const subjects = getSubjectsFor(cls);
      const msgs = validateScheduleInputs(cls, grp, config, subjects);
      const errs = msgs.filter((m) => m.severity === 'error');
      allErrors.push(...errs);
      if (errs.length === 0) {
        results.push(generateClassSchedule(cls, grp, config, subjects));
      }
    }

    if (allErrors.length > 0) {
      setValidationErrors(allErrors);
      setStatusNotice(null);
      return;
    }

    setValidationErrors([]);
    setGeneratedSchedules(results);
    setSubTab('preview');
    setStatusNotice(
      `Generated ${results.length} test series schedule(s) across ${config.totalTests} test(s).`
    );
  };

  const handleSaveBatch = () => {
    if (generatedSchedules.length === 0) return;
    const title =
      generatedSchedules.length === 1
        ? `Class ${generatedSchedules[0].classLevel} (${generatedSchedules[0].group}) · ${generatedSchedules[0].totalTests} Tests`
        : `${generatedSchedules.map((s) => s.classLevel).join(', ')} · ${config.academicYear}`;
    const batch: SavedScheduleBatch = {
      id: `batch_${Date.now()}`,
      title,
      academicYear: config.academicYear,
      createdAt: new Date().toISOString(),
      schedules: generatedSchedules,
    };
    setSavedBatches((prev) => [batch, ...prev]);
    setStatusNotice(`Saved "${title}" to browser storage.`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation Strip */}
      <div className="no-print bg-white border border-rose-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={MONARCH_BRAND.logoPath}
            alt="Monarch Academy Logo"
            referrerPolicy="no-referrer"
            className="h-12 w-auto rounded border border-slate-200 bg-white p-0.5 object-contain shrink-0"
          />
          <div>
            <h1 className="font-display text-lg font-bold text-[#6D0F24]">
              Smart Test Series Scheduler
            </h1>
            <p className="text-xs text-slate-600">
              {settings.academyName || MONARCH_BRAND.name} · {settings.campusName || MONARCH_BRAND.campus} · BISE Lahore / PCTB / PECTAA
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'builder', label: 'Builder' },
                { id: 'syllabus', label: 'Syllabus & PDF' },
                { id: 'preview', label: 'Preview & Export' },
                { id: 'saved', label: 'Saved' },
              ] as { id: SchedulerSubTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  subTab === tab.id
                    ? 'bg-white text-[#0A2259] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateSchedule}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#6D0F24] hover:bg-[#861630] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Generate Smart Schedule</span>
          </button>
        </div>
      </div>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="no-print bg-red-50 border border-red-200 rounded-xl p-4 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B]">
            <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0" />
            <span>Please resolve these scheduling checks before generating:</span>
          </div>
          <ul className="list-disc pl-6 space-y-1 text-xs text-[#991B1B]">
            {validationErrors.map((err) => (
              <li key={err.id}>{err.message}</li>
            ))}
          </ul>
        </div>
      )}

      {statusNotice && (
        <div className="no-print p-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0A2259] font-medium">
          {statusNotice}
        </div>
      )}

      {subTab === 'builder' && (
        <div className="space-y-5">
          <ScheduleSettingsForm config={config} onChange={setConfig} />
          <SyllabusManagerPanel
            classLevel={config.activeClass}
            group={activeGroup}
            academicYear={config.academicYear}
            board={config.board}
            subjects={activeSubjects}
            fetchingOfficial={fetchingOfficial}
            fetchError={fetchError}
            onFetchOfficialSyllabus={handleFetchOfficialSyllabus}
            onLoadSampleReference={handleLoadSampleReference}
            onUploadSubjectPdf={handleUploadSubjectPdf}
            onUpdateSubject={handleUpdateSubject}
            onAddCustomSubject={handleAddCustomSubject}
          />
          <TemplateUploadCard
            template={uploadedTemplate}
            onSetTemplate={setUploadedTemplate}
          />
        </div>
      )}

      {subTab === 'syllabus' && (
        <div className="space-y-5">
          <SyllabusManagerPanel
            classLevel={config.activeClass}
            group={activeGroup}
            academicYear={config.academicYear}
            board={config.board}
            subjects={activeSubjects}
            fetchingOfficial={fetchingOfficial}
            fetchError={fetchError}
            onFetchOfficialSyllabus={handleFetchOfficialSyllabus}
            onLoadSampleReference={handleLoadSampleReference}
            onUploadSubjectPdf={handleUploadSubjectPdf}
            onUpdateSubject={handleUpdateSubject}
            onAddCustomSubject={handleAddCustomSubject}
          />
          <TemplateUploadCard
            template={uploadedTemplate}
            onSetTemplate={setUploadedTemplate}
          />
        </div>
      )}

      {subTab === 'preview' && (
        <SchedulePreviewEditor
          schedules={generatedSchedules}
          uploadedTemplate={uploadedTemplate}
          onUpdateSchedule={(id, updater) =>
            setGeneratedSchedules((prev) => prev.map((s) => (s.id === id ? updater(s) : s)))
          }
          onRegenerate={handleGenerateSchedule}
          onSaveBatch={handleSaveBatch}
        />
      )}

      {subTab === 'saved' && (
        <SavedSchedulesPanel
          batches={savedBatches}
          onLoadBatch={(batch) => {
            setGeneratedSchedules(batch.schedules);
            setSubTab('preview');
          }}
          onDeleteBatch={(batchId) =>
            setSavedBatches((prev) => prev.filter((b) => b.id !== batchId))
          }
        />
      )}
    </div>
  );
}
