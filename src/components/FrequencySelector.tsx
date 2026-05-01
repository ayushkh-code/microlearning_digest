import { DAYS, FREQUENCY_OPTIONS, type DayOption, type FrequencyOption } from "../types";

type FrequencySelectorProps = {
  value: FrequencyOption | "";
  specificDays: DayOption[];
  onFrequencyChange: (frequency: FrequencyOption) => void;
  onSpecificDaysChange: (days: DayOption[]) => void;
  frequencyError?: string;
  daysError?: string;
};

export function FrequencySelector({
  value,
  specificDays,
  onFrequencyChange,
  onSpecificDaysChange,
  frequencyError,
  daysError,
}: FrequencySelectorProps) {
  const toggleDay = (day: DayOption) => {
    if (specificDays.includes(day)) {
      onSpecificDaysChange(specificDays.filter((item) => item !== day));
      return;
    }
    onSpecificDaysChange([...specificDays, day]);
  };

  const showSpecificDays = value === "Specific days";

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-slate-900">Frequency</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FREQUENCY_OPTIONS.map((option) => (
          <label key={option} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
            <input
              type="radio"
              name="frequency"
              className="h-4 w-4 border-slate-300 text-brand-600 focus:ring-brand-600"
              value={option}
              checked={value === option}
              onChange={() => onFrequencyChange(option)}
            />
            <span className="text-sm text-slate-800">{option}</span>
          </label>
        ))}
      </div>
      {frequencyError ? <p className="text-sm text-red-600">{frequencyError}</p> : null}

      {showSpecificDays ? (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <p className="text-sm font-medium text-slate-800">Pick days</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DAYS.map((day) => (
              <label key={day} className="flex cursor-pointer items-center gap-2 rounded-md bg-white px-2 py-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                  checked={specificDays.includes(day)}
                  onChange={() => toggleDay(day)}
                />
                {day}
              </label>
            ))}
          </div>
          {daysError ? <p className="text-sm text-red-600">{daysError}</p> : null}
        </div>
      ) : null}
    </fieldset>
  );
}
