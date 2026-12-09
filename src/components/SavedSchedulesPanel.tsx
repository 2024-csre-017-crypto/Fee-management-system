import React from 'react';
import { FolderOpen, Trash2 } from 'lucide-react';
import type { SavedScheduleBatch } from '../types/scheduler';

interface SavedSchedulesPanelProps {
  batches: SavedScheduleBatch[];
  onLoadBatch: (batch: SavedScheduleBatch) => void;
  onDeleteBatch: (batchId: string) => void;
}

export function SavedSchedulesPanel({
  batches,
  onLoadBatch,
  onDeleteBatch,
}: SavedSchedulesPanelProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="font-display text-base font-bold text-[#0A2259]">
          Saved Test Series Schedules (Browser Storage)
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Previously saved Monarch Academy schedules stored locally in your browser
        </p>
      </div>

      {batches.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
          No saved schedules yet. Generate a schedule and click &ldquo;Save Locally&rdquo; in Preview &amp; Export.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
            >
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  {batch.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  Session {batch.academicYear} · {batch.schedules.length} class sheet(s) · Saved{' '}
                  {new Date(batch.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadBatch(batch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A2259] hover:bg-[#102F78] rounded-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open Schedule</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete saved schedule ${batch.title}`}
                  onClick={() => onDeleteBatch(batch.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#C8102E] bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
