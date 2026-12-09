import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  GeneratedClassSchedule,
  ScheduleRow,
  UploadedExcelTemplate,
} from '../types/scheduler';
import { downloadScheduleExcel } from '../utils/excelGenerator';
import { downloadSchedulePDF } from '../utils/pdfGenerator';
import { MONARCH_BRAND } from '../utils/punjabBoardCatalog';
import {
  formatScheduleDate,
  moveTestGroupToDate,
  renumberExistingOrder,
  sortAndRenumberScheduleRows,
} from '../utils/schedulerEngine';

interface SchedulePreviewEditorProps {
  schedules: GeneratedClassSchedule[];
  uploadedTemplate: UploadedExcelTemplate | null;
  onUpdateSchedule: (scheduleId: string, updater: (prev: GeneratedClassSchedule) => GeneratedClassSchedule) => void;
  onRegenerate: () => void;
  onSaveBatch: () => void;
}

export function SchedulePreviewEditor({
  schedules,
  uploadedTemplate,
  onUpdateSchedule,
  onRegenerate,
  onSaveBatch,
}: SchedulePreviewEditorProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [moveTestNumber, setMoveTestNumber] = useState<number>(1);
  const [moveTargetDate, setMoveTargetDate] = useState<string>('');
  const [newRowTestNumber, setNewRowTestNumber] = useState<number>(1);
  const [newRowDate, setNewRowDate] = useState<string>('');
  const [newRowSubject, setNewRowSubject] = useState<string>('');
  const [newRowDetail, setNewRowDetail] = useState<string>('');

  const safeIndex = Math.min(activeIndex, Math.max(0, schedules.length - 1));
  const schedule = schedules[safeIndex];

  if (!schedule) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <p className="font-display text-base font-bold text-[#0A2259]">
          No Test Series Schedule Generated Yet
        </p>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Configure your Class, Starting/Ending dates, Total Tests, and Official Syllabus, then click &ldquo;Generate Smart Schedule&rdquo; to preview and edit rows before exporting.
        </p>
      </section>
    );
  }

  const testNumbers = Array.from(
    new Set(
      schedule.rows
        .map((r) => r.testNumber)
        .filter((n): n is number => n !== null)
    )
  ).sort((a, b) => a - b);

  const handleFieldChange = (rowId: string, patch: Partial<ScheduleRow>) => {
    onUpdateSchedule(schedule.id, (prev) => {
      const updated = prev.rows.map((r) =>
        r.id === rowId ? { ...r, ...patch, customEdited: true } : r
      );
      return {
        ...prev,
        approved: false,
        rows: patch.date ? sortAndRenumberScheduleRows(updated) : renumberExistingOrder(updated),
      };
    });
  };

  const handleDeleteRow = (rowId: string) => {
    onUpdateSchedule(schedule.id, (prev) => ({
      ...prev,
      approved: false,
      rows: renumberExistingOrder(prev.rows.filter((r) => r.id !== rowId)),
    }));
  };

  const handleDeleteTestBlock = (testNum: number) => {
    onUpdateSchedule(schedule.id, (prev) => ({
      ...prev,
      approved: false,
      rows: renumberExistingOrder(prev.rows.filter((r) => r.testNumber !== testNum)),
    }));
  };

  const handleMoveTestGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTargetDate) return;
    onUpdateSchedule(schedule.id, (prev) => ({
      ...prev,
      approved: false,
      rows: moveTestGroupToDate(prev.rows, moveTestNumber, moveTargetDate),
    }));
    setExportNotice(`Moved Test #${moveTestNumber} to ${formatScheduleDate(moveTargetDate)}.`);
  };

  const handleAddRowOrTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRowSubject.trim() || !newRowDetail.trim()) return;
    const fallbackDate =
      newRowDate ||
      schedule.rows.find((r) => r.testNumber === newRowTestNumber)?.date ||
      schedule.startDate;

    onUpdateSchedule(schedule.id, (prev) => {
      const added: ScheduleRow = {
        id: `custom_${Date.now()}`,
        srNo: null,
        date: fallbackDate,
        displayDate: formatScheduleDate(fallbackDate),
        rowType: 'test',
        testNumber: newRowTestNumber,
        subject: newRowSubject.trim(),
        detail: newRowDetail.trim(),
        isHeavySubject: false,
        customEdited: true,
      };
      const maxTest = Math.max(prev.totalTests, newRowTestNumber);
      return {
        ...prev,
        totalTests: maxTest,
        approved: false,
        rows: sortAndRenumberScheduleRows([...prev.rows, added]),
      };
    });

    setNewRowSubject('');
    setNewRowDetail('');
  };

  const handleExcelDownload = async () => {
    setExportingExcel(true);
    setExportNotice(null);
    try {
      const fname = await downloadScheduleExcel(schedules, uploadedTemplate);
      setExportNotice(`Downloaded Excel workbook: ${fname}`);
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handlePdfDownload = async () => {
    setExportingPdf(true);
    setExportNotice(null);
    try {
      const fname = await downloadSchedulePDF(schedules);
      setExportNotice(`Downloaded A4 PDF schedule: ${fname}`);
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Action & Export Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {schedules.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${
                idx === safeIndex
                  ? 'bg-[#0A2259] text-white border-[#0A2259]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Class {s.classLevel} ({s.group})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Regenerate</span>
          </button>

          <button
            type="button"
            onClick={onSaveBatch}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-[#0A2259]" />
            <span>Save Locally</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSchedule(schedule.id, (prev) => ({
                ...prev,
                approved: !prev.approved,
              }))
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
              schedule.approved
                ? 'bg-emerald-700 text-white'
                : 'bg-white border border-[#0A2259] text-[#0A2259] hover:bg-slate-50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{schedule.approved ? 'Final Schedule Approved' : 'Approve Schedule'}</span>
          </button>

          <button
            type="button"
            onClick={handleExcelDownload}
            disabled={exportingExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{exportingExcel ? 'Building .xlsx...' : 'Download Excel (.xlsx)'}</span>
          </button>

          <button
            type="button"
            onClick={handlePdfDownload}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D26] rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{exportingPdf ? 'Building PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print A4</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="no-print p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
          {exportNotice}
        </div>
      )}

      {/* Warnings */}
      {schedule.warnings.length > 0 && (
        <div className="no-print space-y-2">
          {schedule.warnings.map((w) => (
            <div
              key={w.id}
              role="alert"
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                w.severity === 'error'
                  ? 'bg-red-50 border-red-200 text-[#991B1B]'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{w.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Move Test / Add Row Quick Controls */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleMoveTestGroup}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-2.5"
        >
          <div>
            <label htmlFor="move-test-select" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Move Test #
            </label>
            <select
              id="move-test-select"
              value={moveTestNumber}
              onChange={(e) => setMoveTestNumber(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            >
              {testNumbers.map((t) => (
                <option key={t} value={t}>
                  T #{t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[140px]">
            <label htmlFor="move-test-date" className="block text-[11px] font-semibold text-slate-700 mb-1">
              New Test Date
            </label>
            <input
              id="move-test-date"
              type="date"
              value={moveTargetDate}
              onChange={(e) => setMoveTargetDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Move Test Date</span>
          </button>
        </form>

        <form
          onSubmit={handleAddRowOrTest}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-2"
        >
          <div className="w-16">
            <label htmlFor="add-row-tno" className="block text-[11px] font-semibold text-slate-700 mb-1">
              T #
            </label>
            <input
              id="add-row-tno"
              type="number"
              min={1}
              max={150}
              value={newRowTestNumber}
              onChange={(e) => setNewRowTestNumber(Number(e.target.value) || 1)}
              className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="add-row-date" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Date
            </label>
            <input
              id="add-row-date"
              type="date"
              value={newRowDate}
              onChange={(e) => setNewRowDate(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div className="w-28">
            <label htmlFor="add-row-subj" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Subject
            </label>
            <input
              id="add-row-subj"
              type="text"
              value={newRowSubject}
              onChange={(e) => setNewRowSubject(e.target.value)}
              placeholder="Physics"
              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex-1 min-w-[140px]">
            <label htmlFor="add-row-detail" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Syllabus Detail
            </label>
            <input
              id="add-row-detail"
              type="text"
              value={newRowDetail}
              onChange={(e) => setNewRowDetail(e.target.value)}
              placeholder="Chapter 1: Full"
              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D26] rounded-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </form>
      </div>

      {/* Printable Monarch Academy A4 Sheet */}
      <div className="print-sheet bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm">
        {/* Institutional Banner matching Monarch Academy Branding */}
        <div className="p-4 sm:p-5 border-b-2 border-[#0A2259] flex flex-col sm:flex-row items-center gap-4">
          <img
            src={MONARCH_BRAND.logoPath}
            alt="Monarch Academy Official Logo"
            referrerPolicy="no-referrer"
            className="h-16 sm:h-20 w-auto object-contain shrink-0"
          />
          <div className="flex-1 text-center sm:text-left">
            <div className="bg-[#0A2259] text-white px-4 py-1.5 rounded-t-md">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide">
                {MONARCH_BRAND.name} — {MONARCH_BRAND.campus}
              </h2>
            </div>
            <div className="bg-slate-50 border border-t-0 border-slate-200 px-4 py-1.5 text-xs text-slate-700">
              {MONARCH_BRAND.address} · Contact: {MONARCH_BRAND.phones}
            </div>
            <div className="bg-[#C8102E] text-white px-4 py-1.5 rounded-b-md text-xs font-bold tracking-wide mt-1">
              {schedule.headingTitle}
            </div>
          </div>
        </div>

        {/* Interactive Schedule Table (Sr. # | Date | T # | Subject | Detail) */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#0A2259] text-white">
                <th className="py-2.5 px-2.5 border border-[#0A2259] text-center w-14 font-semibold">
                  Sr. #
                </th>
                <th className="py-2.5 px-3 border border-[#0A2259] text-center w-40 font-semibold">
                  Date
                </th>
                <th className="py-2.5 px-2 border border-[#0A2259] text-center w-16 font-semibold">
                  T #
                </th>
                <th className="py-2.5 px-3 border border-[#0A2259] text-left w-44 font-semibold">
                  Subject
                </th>
                <th className="py-2.5 px-3 border border-[#0A2259] text-left font-semibold">
                  Detail
                </th>
                <th className="no-print py-2.5 px-2 border border-[#0A2259] text-center w-24 font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {schedule.rows.map((row) => {
                const isSunday = row.rowType === 'sunday';
                const isHoliday = row.rowType === 'holiday';
                const isFull = row.rowType === 'full_syllabus';
                const isRev = row.rowType === 'revision';

                return (
                  <tr
                    key={row.id}
                    className={
                      isSunday
                        ? 'bg-red-50 text-[#991B1B] font-semibold'
                        : isHoliday
                          ? 'bg-amber-50 text-amber-900 font-semibold'
                          : isFull
                            ? 'bg-blue-50/70'
                            : isRev
                              ? 'bg-slate-50'
                              : 'bg-white hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-2 px-2 border border-slate-200 text-center font-mono tabular-nums text-slate-700">
                      {row.srNo ?? ''}
                    </td>
                    <td className="py-2 px-2.5 border border-slate-200 text-center font-mono tabular-nums">
                      {isSunday ? (
                        'Sunday'
                      ) : (
                        <input
                          type="date"
                          aria-label={`Date for Sr ${row.srNo ?? row.id}`}
                          value={row.date}
                          onChange={(e) =>
                            handleFieldChange(row.id, { date: e.target.value })
                          }
                          className="w-full bg-transparent text-center font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#0A2259] rounded px-1 py-0.5"
                        />
                      )}
                    </td>
                    <td className="py-2 px-2 border border-slate-200 text-center font-mono tabular-nums font-bold text-[#0A2259]">
                      {isSunday ? (
                        <span className="text-[#991B1B]">Sunday</span>
                      ) : isHoliday ? (
                        <span className="text-amber-800">Holiday</span>
                      ) : (
                        <input
                          type="number"
                          min={1}
                          aria-label={`Test number for Sr ${row.srNo ?? row.id}`}
                          value={row.testNumber ?? ''}
                          onChange={(e) =>
                            handleFieldChange(row.id, {
                              testNumber: Number(e.target.value) || 1,
                            })
                          }
                          className="w-12 bg-transparent text-center font-mono font-bold text-xs focus:outline-none focus:ring-1 focus:ring-[#0A2259] rounded py-0.5"
                        />
                      )}
                    </td>
                    <td className="py-2 px-2.5 border border-slate-200 font-semibold">
                      {isSunday || isHoliday ? (
                        ''
                      ) : (
                        <input
                          type="text"
                          aria-label={`Subject for Sr ${row.srNo ?? row.id}`}
                          value={row.subject}
                          onChange={(e) =>
                            handleFieldChange(row.id, { subject: e.target.value })
                          }
                          className="w-full bg-transparent font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0A2259] rounded px-1 py-0.5"
                        />
                      )}
                    </td>
                    <td className="py-2 px-2.5 border border-slate-200">
                      <input
                        type="text"
                        aria-label={`Syllabus detail for ${row.subject || row.rowType} row ${row.srNo ?? row.id}`}
                        value={row.detail}
                        onChange={(e) =>
                          handleFieldChange(row.id, { detail: e.target.value })
                        }
                        className="w-full bg-transparent focus:outline-none focus:ring-1 focus:ring-[#0A2259] rounded px-1 py-0.5"
                      />
                    </td>
                    <td className="no-print py-1.5 px-2 border border-slate-200 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          aria-label={`Delete row ${row.srNo ?? row.id}`}
                          onClick={() => handleDeleteRow(row.id)}
                          className="p-1 text-slate-500 hover:text-[#C8102E] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        {row.testNumber !== null && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTestBlock(row.testNumber!)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold text-[#C8102E] hover:bg-red-50 rounded cursor-pointer"
                            title={`Remove entire Test #${row.testNumber}`}
                          >
                            -T{row.testNumber}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
