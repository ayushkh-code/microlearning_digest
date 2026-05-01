import { READING_TIME_OPTIONS, type ReadingTimeOption } from "../types";

type ReadingTimeSelectorProps = {
  value: ReadingTimeOption;
  onChange: (readingTime: ReadingTimeOption) => void;
};

export function ReadingTimeSelector({ value, onChange }: ReadingTimeSelectorProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-slate-900">Reading time (optional)</legend>
      <p className="text-sm text-slate-600">Default: 5 minutes if you skip this.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {READING_TIME_OPTIONS.map((option) => (
          <label key={option} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
            <input
              type="radio"
              name="readingTime"
              className="h-4 w-4 border-slate-300 text-brand-600 focus:ring-brand-600"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span className="text-sm text-slate-800">{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
