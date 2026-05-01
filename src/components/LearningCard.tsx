import { useState } from "react";

type LearningCardProps = {
  title: string;
  summaryLines: string[];
  expandedText: string;
  sourceUrl: string;
};

export function LearningCard({ title, summaryLines, expandedText, sourceUrl }: LearningCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <h4 className="text-base font-semibold text-slate-900">{title}</h4>
      <div className="mt-2 space-y-1">
        {summaryLines.map((line) => (
          <p key={line} className="text-sm leading-6 text-slate-700">
            {line}
          </p>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 text-sm font-medium text-brand-700 hover:text-brand-600"
        onClick={() => setExpanded((prev) => !prev)}
      >
        {expanded ? "Hide details" : "Read more"}
      </button>
      {expanded ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-slate-700">{expandedText}</p>
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex text-sm font-medium text-brand-700 hover:text-brand-600"
          >
            Go deeper
          </a>
        </div>
      ) : null}
    </article>
  );
}
