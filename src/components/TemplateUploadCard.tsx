import React, { useState } from 'react';
import { FileSpreadsheet, RotateCcw, Upload } from 'lucide-react';
import type { UploadedExcelTemplate } from '../types/scheduler';
import { inspectUploadedExcelTemplate } from '../utils/excelGenerator';

interface TemplateUploadCardProps {
  template: UploadedExcelTemplate | null;
  onSetTemplate: (template: UploadedExcelTemplate | null) => void;
}

export function TemplateUploadCard({ template, onSetTemplate }: TemplateUploadCardProps) {
  const [inspecting, setInspecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setInspecting(true);
    setError(null);
    try {
      const parsed = await inspectUploadedExcelTemplate(file);
      onSetTemplate(parsed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to parse the uploaded .xlsx workbook.'
      );
    } finally {
      setInspecting(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0A2259]">
            Excel Template & Layout Preservation
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Upload your existing Monarch Academy schedule (.xlsx) to preserve its exact columns, merges, fonts, borders & Sunday rows, or use our matching Monarch Academy A4 template.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-lg cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>{inspecting ? 'Inspecting...' : 'Upload .xlsx Template'}</span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Upload existing Excel schedule template"
              className="sr-only"
              onChange={handleFile}
            />
          </label>
          {template && (
            <button
              type="button"
              onClick={() => onSetTemplate(null)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Use Built-in Template</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {template ? (
        <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#0A2259]">
            <FileSpreadsheet className="w-4 h-4 text-[#C8102E] shrink-0" />
            <span>Active Reference Template: {template.fileName}</span>
          </div>
          <p className="font-mono tabular-nums text-slate-600">
            Sheet: {template.sheetName} · Header Row: {template.headerRowIndex} · Columns Detected: Sr.#{template.columns.srCol} / Date#{template.columns.dateCol} / T#{template.columns.testNoCol} / Subject#{template.columns.subjectCol} / Detail#{template.columns.detailCol} · Merges: {template.mergeCount}
          </p>
          <p className="text-slate-500">
            Original uploaded file is cloned in memory and never overwritten. Sunday formatting and column widths are preserved on export.
          </p>
        </div>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700">
          <p className="font-semibold text-[#0A2259]">
            Built-In Monarch Academy Reference Format Active
          </p>
          <p className="mt-0.5 text-slate-600">
            Columns: <span className="font-mono">Sr. # | Date | T # | Subject | Detail</span> · Merged Date &amp; T # cells per test · Dedicated Sunday rows · Embedded Monarch Academy Logo · A4 Print Setup &amp; Repeated Headers
          </p>
        </div>
      )}
    </section>
  );
}
