import { LearningCard } from "./LearningCard";

const SAMPLE_TOPICS = [
  {
    title: "Indian History",
    summaryLines: [
      "The Maurya Empire (322 BCE) unified large parts of the subcontinent.",
      "Ashoka shifted from conquest to governance after the Kalinga war.",
      "Administrative models from this era shaped later empires.",
    ],
    expandedText:
      "The Mauryan state demonstrated large-scale governance through centralized taxation, roads, and provincial administration. Ashoka's inscriptions also show early public policy messaging across regions and languages.",
    sourceUrl: "https://www.britannica.com/topic/Mauryan-empire",
  },
  {
    title: "Tech News",
    summaryLines: [
      "AI copilots are moving from coding tools into office workflows.",
      "Enterprises are prioritizing secure model deployment over novelty.",
      "Edge AI adoption is rising for privacy-sensitive use cases.",
    ],
    expandedText:
      "The current trend is practical AI deployment: reducing repetitive work, integrating with existing systems, and meeting compliance requirements. Teams are evaluating latency, cost, and data handling before scaling usage.",
    sourceUrl: "https://www.reuters.com/technology/",
  },
  {
    title: "World History",
    summaryLines: [
      "The Silk Road connected trade routes from East Asia to Europe.",
      "Ideas, religions, and technologies spread alongside goods.",
      "These exchanges reshaped economies far beyond local regions.",
    ],
    expandedText:
      "Beyond commerce, the Silk Road enabled sustained cross-cultural contact. Paper-making, artistic motifs, and scientific methods moved across societies and influenced education, statecraft, and economic systems.",
    sourceUrl: "https://www.history.com/topics/ancient-middle-east/silk-road",
  },
];

export function EmailPreview() {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-900">Sample email preview</h3>
        <p className="text-sm text-slate-600">How your learning feed emails are structured.</p>
      </div>
      <div className="space-y-3">
        {SAMPLE_TOPICS.map((topic) => (
          <LearningCard key={topic.title} {...topic} />
        ))}
      </div>
    </section>
  );
}
