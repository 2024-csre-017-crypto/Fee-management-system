import React, { useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import type {
  ClassLevel,
  FrequencyMode,
  SchedulerConfig,
  StudyGroup,
} from '../types/scheduler';
import { ACADEMIC_YEARS, CLASS_GROUPS } from '../utils/punjabBoardCatalog';

interface ScheduleSettingsFormProps {
  config: SchedulerConfig;
  onChange: (updater: (prev: SchedulerConfig) => SchedulerConfig) => void;
}

const ALL_CLASSES: ClassLevel[] = ['9th', '10th', '11th', '12th'];
const WEEKDAYS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
];

export function ScheduleSettingsForm({ config, onChange }: ScheduleSettingsFormProps) {
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayLabel, setHolidayLabel] = useState('');

  const activeGroup = config.groupByClass[config.activeClass];
  const validGroups = CLASS_GROUPS[config.activeClass];

  const toggleClassSelection = (cls: ClassLevel) => {
    onChange((prev) => {
      const exists = prev.selectedClasses.includes(cls);
      let nextSelected = exists
        ? prev.selectedClasses.filter((c) => c !== cls)
        : [...prev.selectedClasses, cls];
      if (nextSelected.length === 0) nextSelected = [cls];
      const nextActive = nextSelected.includes(prev.activeClass)
        ? prev.activeClass
        : nextSelected[0];
      return {
        ...prev,
        selectedClasses: nextSelected,
        activeClass: nextActive,
      };
    });
  };

  const toggleWeekday = (day: number) => {
    onChange((prev) => {
      const exists = prev.customWeekdays.includes(day);
      const next = exists
        ? prev.customWeekdays.filter((d) => d !== day)
        : [...prev.customWeekdays, day].sort((a, b) => a - b);
      return {
        ...prev,
        customWeekdays: next.length > 0 ? next : [day],
      };
    });
  };

  const addHoliday = () => {
    if (!holidayDate) return;
    onChange((prev) => {
      if (prev.customHolidays.some((h) => h.date === holidayDate)) return prev;
      return {
        ...prev,
        customHolidays: [
          ...prev.customHolidays,
          {
            id: `hol_${holidayDate}`,
            date: holidayDate,
            label: holidayLabel.trim() || 'Gazetted Holiday',
          },
        ].sort((a, b) => a.date.localeCompare(b.date)),
      };
    });
    setHolidayDate('');
    setHolidayLabel('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Basic Settings Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-bold text-[#0A2259]">
            Basic Settings
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Select class, BISE Lahore group, academic session, and date window
          </p>
        </div>

        {/* Class Selector (supports multi-class worksheets) */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            Classes Included (separate Excel tabs when multiple selected)
          </span>
          <div className="grid grid-cols-4 gap-2">
            {ALL_CLASSES.map((cls) => {
              const checked = config.selectedClasses.includes(cls);
              const isActive = config.activeClass === cls;
              return (
                <div
                  key={cls}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#0A2259] text-white border-[#0A2259]'
                      : checked
                        ? 'bg-slate-50 text-[#0A2259] border-[#0A2259]/40'
                        : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        selectedClasses: prev.selectedClasses.includes(cls)
                          ? prev.selectedClasses
                          : [...prev.selectedClasses, cls],
                        activeClass: cls,
                      }))
                    }
                    className="flex-1 text-left cursor-pointer whitespace-nowrap"
                  >
                    {cls}
                  </button>
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={`Include Class ${cls}`}
                    onChange={() => toggleClassSelection(cls)}
                    className="h-3.5 w-3.5 rounded border-slate-300 cursor-pointer accent-[#C8102E]"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="board-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Board
            </label>
            <select
              id="board-select"
              value={config.board}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, board: e.target.value as 'BISE Lahore' }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            >
              <option value="BISE Lahore">BISE Lahore</option>
            </select>
          </div>

          <div>
            <label htmlFor="academic-year-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Year
            </label>
            <select
              id="academic-year-select"
              value={config.academicYear}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, academicYear: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            >
              {ACADEMIC_YEARS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="group-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Study Group ({config.activeClass})
            </label>
            <select
              id="group-select"
              value={activeGroup}
              onChange={(e) => {
                const nextGroup = e.target.value as StudyGroup;
                onChange((prev) => ({
                  ...prev,
                  groupByClass: {
                    ...prev.groupByClass,
                    [prev.activeClass]: nextGroup,
                  },
                }));
              }}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            >
              {validGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Window & Total Tests */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="start-date-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Starting Date
            </label>
            <input
              id="start-date-input"
              type="date"
              value={config.startDate}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, startDate: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor={config.dateMode === 'end_date' ? 'end-date-input' : 'total-days-input'}
                className="text-xs font-semibold text-slate-700"
              >
                {config.dateMode === 'end_date' ? 'Ending Date' : 'Total Days'}
              </label>
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    dateMode: prev.dateMode === 'end_date' ? 'total_days' : 'end_date',
                  }))
                }
                className="text-[11px] font-semibold text-[#C8102E] hover:underline cursor-pointer"
              >
                {config.dateMode === 'end_date' ? 'Use Days' : 'Use End Date'}
              </button>
            </div>
            {config.dateMode === 'end_date' ? (
              <input
                id="end-date-input"
                type="date"
                value={config.endDate}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, endDate: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
              />
            ) : (
              <input
                id="total-days-input"
                type="number"
                min={1}
                max={365}
                value={config.totalDays}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, totalDays: Number(e.target.value) || 30 }))
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
              />
            )}
          </div>

          <div>
            <label htmlFor="total-tests-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Total Number of Tests
            </label>
            <input
              id="total-tests-input"
              type="number"
              min={1}
              max={120}
              value={config.totalTests}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, totalTests: Number(e.target.value) || 1 }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            />
          </div>
        </div>
      </section>

      {/* Scheduling Settings Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-bold text-[#0A2259]">
            Scheduling Rules &amp; Holidays
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Configure cadence, subjects per day, revision tests, and holidays
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="frequency-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Test Frequency
            </label>
            <select
              id="frequency-select"
              value={config.frequencyMode}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  frequencyMode: e.target.value as FrequencyMode,
                }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2259]"
            >
              <option value="weekly">Weekly (Every 7 Days)</option>
              <option value="daily">Daily Tests</option>
              <option value="alternate">Alternate Days</option>
              <option value="every_n_days">Every N Days</option>
              <option value="custom_weekdays">Custom Weekdays</option>
            </select>
          </div>

          {config.frequencyMode === 'every_n_days' && (
            <div>
              <label htmlFor="interval-days-input" className="block text-xs font-semibold text-slate-700 mb-1">
                Interval (Days)
              </label>
              <input
                id="interval-days-input"
                type="number"
                min={1}
                max={30}
                value={config.intervalDays}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, intervalDays: Number(e.target.value) || 3 }))
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label htmlFor="subjects-per-day-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Subjects Per Date
            </label>
            <input
              id="subjects-per-day-input"
              type="number"
              min={1}
              max={10}
              disabled={!config.allowMultipleSubjectsPerDate}
              value={config.allowMultipleSubjectsPerDate ? config.subjectsPerDay : 1}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, subjectsPerDay: Number(e.target.value) || 1 }))
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.allowMultipleSubjectsPerDate}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    allowMultipleSubjectsPerDate: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-[#0A2259]"
              />
              <span>Multiple subjects per date</span>
            </label>
          </div>
        </div>

        {config.frequencyMode === 'custom_weekdays' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 mr-1">Test Days:</span>
            {WEEKDAYS.map((w) => {
              const active = config.customWeekdays.includes(w.day);
              return (
                <button
                  key={w.day}
                  type="button"
                  onClick={() => toggleWeekday(w.day)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                    active
                      ? 'bg-[#0A2259] text-white border-[#0A2259]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.sundayHoliday}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, sundayHoliday: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-[#C8102E]"
            />
            <span>Sunday Holiday (insert Sunday rows)</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.avoidHeavySubjectClustering}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  avoidHeavySubjectClustering: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-[#0A2259]"
            />
            <span>Balance heavy STEM subjects</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeRevisionTests}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  includeRevisionTests: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-[#0A2259]"
            />
            <span>Include Half-Book / Revision Tests</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeFinalFullSyllabusTest}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  includeFinalFullSyllabusTest: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-[#0A2259]"
            />
            <span>Include Final Full-Syllabus Test</span>
          </label>
        </div>

        {/* Custom Holidays */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#C8102E]" />
              <span>Custom Holiday:</span>
            </div>
            <input
              type="date"
              value={holidayDate}
              aria-label="Custom holiday date"
              onChange={(e) => setHolidayDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={holidayLabel}
              aria-label="Custom holiday name"
              onChange={(e) => setHolidayLabel(e.target.value)}
              placeholder="Holiday label (e.g. Kashmir Day)"
              className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="button"
              onClick={addHoliday}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0A2259] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          {config.customHolidays.length > 0 && (
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 pt-1">
              {config.customHolidays.map((h) => (
                <span key={h.id} className="inline-flex items-center gap-1.5">
                  <span className="font-mono tabular-nums">{h.date}</span>
                  <span>({h.label})</span>
                  <button
                    type="button"
                    aria-label={`Remove holiday ${h.date}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        customHolidays: prev.customHolidays.filter((x) => x.id !== h.id),
                      }))
                    }
                    className="text-[#C8102E] hover:text-red-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
