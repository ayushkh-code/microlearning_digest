import type { SignupPreferences } from "../types";

type ConfirmationSummaryProps = {
  preferences: SignupPreferences;
  onEdit: () => void;
};

export function ConfirmationSummary({ preferences, onEdit }: ConfirmationSummaryProps) {
  return (
    <section className="card space-y-4 p-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          You're set. Your learning feed will arrive based on your schedule.
        </h2>
      </div>
      <dl className="space-y-2 text-sm text-slate-700">
        <div>
          <dt className="font-semibold text-slate-900">Email</dt>
          <dd>{preferences.email}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">Frequency</dt>
          <dd>{preferences.frequency}</dd>
        </div>
        {preferences.frequency === "Specific days" ? (
          <div>
            <dt className="font-semibold text-slate-900">Specific days</dt>
            <dd>{preferences.specificDays.join(", ")}</dd>
          </div>
        ) : null}
        <div>
          <dt className="font-semibold text-slate-900">Categories</dt>
          <dd>{preferences.categories.join(", ")}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">Reading time</dt>
          <dd>{preferences.readingTime}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">First email</dt>
          <dd>{preferences.sendImmediately ? "Send immediately" : "Start on schedule"}</dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={onEdit}
        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        Edit preferences
      </button>
    </section>
  );
}
