import { useEffect, useState } from "react";
import { ConfirmationSummary } from "./components/ConfirmationSummary";
import { EmailPreview } from "./components/EmailPreview";
import { SignupForm } from "./components/SignupForm";
import type { SignupPreferences } from "./types";

const STORAGE_KEY = "microlearning.preferences.v1";

function App() {
  const [submittedPreferences, setSubmittedPreferences] = useState<SignupPreferences | null>(null);
  const [hydratedValues, setHydratedValues] = useState<SignupPreferences | undefined>(undefined);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (!cached) return;
      const parsed = JSON.parse(cached) as SignupPreferences;
      setHydratedValues(parsed);
    } catch {
      // Ignore malformed local data.
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const handleSubmit = (values: SignupPreferences) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
    setSubmittedPreferences(values);
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="mb-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">Microlearning Email</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Daily microlearning, without the social media slop.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
          Pick topics, set your reading time, and get concise learning emails on your schedule.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          {submittedPreferences ? (
            <ConfirmationSummary preferences={submittedPreferences} onEdit={() => setSubmittedPreferences(null)} />
          ) : (
            <SignupForm initialValues={hydratedValues} onSubmit={handleSubmit} />
          )}
        </div>
        <div>
          <EmailPreview />
        </div>
      </section>
    </main>
  );
}

export default App;
