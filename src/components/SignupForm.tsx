import { useMemo, useState } from "react";
import { CategorySelector } from "./CategorySelector";
import { FrequencySelector } from "./FrequencySelector";
import { ReadingTimeSelector } from "./ReadingTimeSelector";
import type { FormErrors, SignupPreferences } from "../types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEFAULT_VALUES: SignupPreferences = {
  email: "",
  frequency: "",
  specificDays: [],
  categories: [],
  readingTime: "5 minutes",
  sendImmediately: false,
};

type SignupFormProps = {
  initialValues?: SignupPreferences;
  onSubmit: (values: SignupPreferences) => void;
};

export function SignupForm({ initialValues, onSubmit }: SignupFormProps) {
  const mergedDefaults = useMemo(
    () => ({
      ...DEFAULT_VALUES,
      ...initialValues,
      readingTime: initialValues?.readingTime ?? "5 minutes",
      sendImmediately: initialValues?.sendImmediately ?? false,
    }),
    [initialValues],
  );

  const [values, setValues] = useState<SignupPreferences>(mergedDefaults);
  const [errors, setErrors] = useState<FormErrors>({});

  const updateField = <K extends keyof SignupPreferences>(key: K, value: SignupPreferences[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const validate = () => {
    const nextErrors: FormErrors = {};

    if (!values.email || !EMAIL_REGEX.test(values.email)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!values.frequency) {
      nextErrors.frequency = "Please select a frequency.";
    }
    if (values.frequency === "Specific days" && values.specificDays.length === 0) {
      nextErrors.specificDays = "Pick at least one day.";
    }
    if (values.categories.length === 0) {
      nextErrors.categories = "Select at least one category.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    onSubmit(values);
  };

  return (
    <form className="card space-y-6 p-5 sm:p-6" onSubmit={handleSubmit} noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-semibold text-slate-900">
          Email address
        </label>
        <input
          id="email"
          type="email"
          className="input-base"
          placeholder="you@example.com"
          value={values.email}
          onChange={(event) => updateField("email", event.target.value)}
        />
        {errors.email ? <p className="text-sm text-red-600">{errors.email}</p> : null}
      </div>

      <FrequencySelector
        value={values.frequency}
        specificDays={values.specificDays}
        onFrequencyChange={(frequency) => updateField("frequency", frequency)}
        onSpecificDaysChange={(specificDays) => updateField("specificDays", specificDays)}
        frequencyError={errors.frequency}
        daysError={errors.specificDays}
      />

      <CategorySelector
        selected={values.categories}
        onChange={(categories) => updateField("categories", categories)}
        error={errors.categories}
      />

      <ReadingTimeSelector
        value={values.readingTime}
        onChange={(readingTime) => updateField("readingTime", readingTime)}
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-slate-900">Delivery preference</legend>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
            checked={values.sendImmediately}
            onChange={(event) => updateField("sendImmediately", event.target.checked)}
          />
          <span className="text-sm text-slate-800">Send me my first learning email immediately</span>
        </label>
      </fieldset>

      <button
        type="submit"
        className="w-full rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"
      >
        Create my learning feed
      </button>
    </form>
  );
}
