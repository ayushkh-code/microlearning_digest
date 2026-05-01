import "dotenv/config";
import cors from "cors";
import express from "express";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resend } from "resend";

const app = express();
const PORT = Number(process.env.PORT || 8787);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "subscribers.json");
const LOG_PREFIX = "[microlearning-api]";
const SCHEDULER_INTERVAL_MS = 60_000;
let schedulerTickActive = false;

app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "1mb" }));

function validatePayload(body) {
  const errors = [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const allowedFrequency = new Set(["Twice daily", "Daily", "Specific days", "Weekly"]);
  const allowedReadingTime = new Set(["5 minutes", "10 minutes", "15 minutes"]);
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

  if (!body || typeof body !== "object") errors.push("Invalid payload.");
  if (!body.email || !emailRegex.test(String(body.email))) errors.push("Valid email is required.");
  if (!allowedFrequency.has(body.frequency)) errors.push("Valid frequency is required.");
  if (body.frequency === "Specific days" && (!Array.isArray(body.specificDays) || body.specificDays.length === 0)) {
    errors.push("Select at least one specific day.");
  }
  if (!Array.isArray(body.categories) || body.categories.length === 0) {
    errors.push("Select at least one category.");
  }
  if (body.readingTime && !allowedReadingTime.has(body.readingTime)) {
    errors.push("Reading time must be 5, 10, or 15 minutes.");
  }
  if (!body.preferredTime || !timeRegex.test(String(body.preferredTime))) {
    errors.push("Preferred delivery time must be in HH:MM format.");
  }

  return errors;
}

function decodeXml(value) {
  return String(value || "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function stripHtml(value) {
  return decodeXml(String(value || "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value, length) {
  const text = String(value || "").trim();
  if (text.length <= length) return text;
  return `${text.slice(0, Math.max(0, length - 1)).trimEnd()}...`;
}

function toHeadlineCase(value) {
  const text = String(value || "").trim();
  if (!text) return text;
  return text
    .split(" ")
    .map((part) => {
      if (!part) return part;
      if (part.toUpperCase() === part && part.length <= 4) return part;
      return part[0].toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function splitSentences(value) {
  const text = stripHtml(value);
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cleanHeadline(rawTitle) {
  const title = String(rawTitle || "")
    .replace(/\s+-\s+[^-]+$/, "")
    .replace(/\s+\|\s+[^|]+$/, "")
    .replace(/\s*:\s*live updates$/i, "")
    .replace(/\s*-\s*live updates$/i, "")
    .trim();
  return toHeadlineCase(title);
}

function categoryMeta(category) {
  const map = {
    "Business news": { icon: "💼", badge: "Business", bigIdea: "Corporate strategy is being reshaped by financing pressure, pricing power, and consolidation bets." },
    "Tech news": { icon: "🧠", badge: "Tech", bigIdea: "Competition is shifting from product demos to execution: distribution, margins, and defensibility." },
    "M&A": { icon: "🤝", badge: "Deals", bigIdea: "Deal activity is returning, but financing terms and integration risk are deciding outcomes." },
    "CEOs": { icon: "🧭", badge: "Leadership", bigIdea: "CEO priorities are converging on execution quality, cash discipline, and credible guidance." },
    "Earnings": { icon: "📊", badge: "Results", bigIdea: "The market is rewarding durable guidance and penalizing noisy quarter-to-quarter beats." },
    "Stock markets": { icon: "📈", badge: "Markets", bigIdea: "Market direction remains highly sensitive to concentration, rates, and positioning shifts." },
    Politics: { icon: "🏛️", badge: "Policy", bigIdea: "Policy timing is starting to matter as much as policy direction for markets and operators." },
    Science: { icon: "🔬", badge: "Science", bigIdea: "Research momentum is strongest where findings are quickly translated into practical deployment paths." },
    Economics: { icon: "📈", badge: "Macro", bigIdea: "The macro picture is increasingly driven by inflation stickiness, labor resilience, and energy volatility." },
    "Personal finance": { icon: "💳", badge: "Money", bigIdea: "Household outcomes are diverging based on debt costs, savings discipline, and portfolio positioning." },
    AI: { icon: "🤖", badge: "AI", bigIdea: "AI adoption is moving from experimentation to infrastructure decisions with real cost and control trade-offs." },
  };
  return map[category] || { icon: "🗞️", badge: "Briefing", bigIdea: "Key developments are converging across policy, markets, and technology." };
}

function readingPlan(readingTime) {
  if (readingTime === "5 minutes") return { maxCategories: 2, maxItemsPerCategory: 2 };
  if (readingTime === "10 minutes") return { maxCategories: 4, maxItemsPerCategory: 3 };
  return { maxCategories: 5, maxItemsPerCategory: 4 };
}

function parseSourceFromTitle(rawTitle) {
  const text = String(rawTitle || "");
  const separators = [" - ", " | ", " — "];
  for (const sep of separators) {
    const idx = text.lastIndexOf(sep);
    if (idx > 0) return text.slice(idx + sep.length).trim();
  }
  return "";
}

function isPreferredSource(source) {
  if (!source) return true;
  const s = source.toLowerCase();
  const preferred = [
    "reuters",
    "bloomberg",
    "financial times",
    "ft",
    "wsj",
    "wall street journal",
    "the economist",
    "bbc",
    "ap news",
    "associated press",
    "cnbc",
    "nikkei",
    "fortune",
    "forbes",
    "techcrunch",
    "the verge",
    "wired",
    "nature",
    "science",
    "imf",
  ];
  return preferred.some((p) => s.includes(p));
}

function buildWatchNext(category, headline, description) {
  const text = `${headline} ${description}`.toLowerCase();
  if (text.includes("acquisition") || text.includes("merger") || text.includes("deal")) {
    return "Watch next: Whether this triggers copycat dealmaking or tighter financing terms in the same sector.";
  }
  if (text.includes("earnings") || text.includes("guidance")) {
    return "Watch next: The next earnings cycle for confirmation that this is trend-level, not quarter noise.";
  }
  if (text.includes("regulation") || text.includes("policy") || text.includes("tariff") || text.includes("law")) {
    return "Watch next: Implementation details, not announcements, because timelines and carve-outs usually decide impact.";
  }
  if (text.includes("launch") || text.includes("product") || text.includes("model")) {
    return "Watch next: Customer adoption speed and pricing durability over the next two reporting cycles.";
  }
  if (text.includes("inflation") || text.includes("rates") || text.includes("jobs") || text.includes("labor")) {
    return "Watch next: The next inflation and labor prints, since they are likely to reset policy expectations.";
  }
  return "Watch next: Follow-through signals over the next 2-4 weeks to see whether this becomes a durable shift.";
}

function buildImportanceLine(category, headline, description) {
  const text = `${headline} ${description}`.toLowerCase();
  if (category === "Business news") {
    return "Why it matters: This changes how operators think about margin durability, financing appetite, and competitive positioning.";
  }
  if (category === "Tech news" || category === "AI") {
    return "Why it matters: The story is less about hype and more about who can ship reliably at scale with acceptable unit economics.";
  }
  if (category === "Economics") {
    return "Why it matters: This feeds directly into expectations for rates, hiring plans, and risk appetite.";
  }
  if (text.includes("regulation") || text.includes("policy")) {
    return "Why it matters: Execution risk now sits in policy details, enforcement cadence, and edge-case exemptions.";
  }
  return "Why it matters: This is one of those signals that can quietly reroute decisions across strategy, budgeting, and timing.";
}

function buildDigestSubject(payload, teaserHeadlines) {
  const cleaned = (teaserHeadlines || [])
    .map((h) => truncate(cleanHeadline(h), 58))
    .filter(Boolean);

  const frequencyLabel = payload.frequency || "Daily";
  const prefix = `${frequencyLabel} Microlearning digest:`;

  if (cleaned.length >= 2) {
    return truncate(`${prefix} ${cleaned[0]} | ${cleaned[1]}`, 130);
  }
  if (cleaned.length === 1) {
    return truncate(`${prefix} ${cleaned[0]}`, 120);
  }

  const categoryTeaser = (payload.categories || []).slice(0, 2).join(" + ");
  if (categoryTeaser) {
    return truncate(`${prefix} ${categoryTeaser}`, 110);
  }
  return `${frequencyLabel} Microlearning digest`;
}

function extractTag(xmlChunk, tagName) {
  const match = xmlChunk.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "i"));
  return match ? match[1] : "";
}

function parseRssItems(xmlText) {
  const items = [];
  const matches = xmlText.match(/<item>[\s\S]*?<\/item>/gi) || [];

  for (const chunk of matches) {
    const titleRaw = stripHtml(extractTag(chunk, "title"));
    const descriptionRaw = stripHtml(extractTag(chunk, "description"));
    const linkRaw = stripHtml(extractTag(chunk, "link"));
    const pubDateRaw = stripHtml(extractTag(chunk, "pubDate"));
    if (!titleRaw || !linkRaw) continue;

    const title = titleRaw.replace(/\s+-\s+[^-]+$/, "").trim();
    const source = parseSourceFromTitle(titleRaw);
    items.push({
      title,
      description: descriptionRaw,
      link: linkRaw,
      pubDate: pubDateRaw,
      source,
    });
  }

  return items;
}

function categoryToQuery(category) {
  const map = {
    "Business news": "company earnings merger acquisition strategy",
    "Tech news": "technology companies product launch cloud semiconductor",
    "M&A": "mergers acquisitions takeover buyout dealmakers",
    "CEOs": "CEO leadership strategy executive interview guidance",
    "Earnings": "quarterly earnings results outlook guidance",
    "Stock markets": "stock market index rally selloff volatility",
    Politics: "geopolitics election policy regulation",
    Science: "science breakthrough climate medicine research",
    Economics: "inflation interest rates central bank labor market",
    "Personal finance": "personal finance savings investing credit debt",
    AI: "AI companies model launch enterprise adoption",
  };

  return map[category] || category;
}

function categoryFallbackQueries(category) {
  const map = {
    "M&A": [
      "mergers acquisitions deal Reuters Bloomberg",
      "takeover bid transaction advisory",
      "private equity buyout financing",
    ],
    Politics: [
      "election policy regulation Reuters AP BBC",
      "government legislation senate parliament",
      "geopolitics sanctions diplomacy",
    ],
  };
  return map[category] || [];
}

function makeGoogleNewsRssUrl(query) {
  const encoded = encodeURIComponent(query);
  return `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`;
}

function formatRelativeContext(pubDate) {
  if (!pubDate) return "Current developments";
  const date = new Date(pubDate);
  if (Number.isNaN(date.getTime())) return "Current developments";
  return `Published ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

function filterAndSortNewsItems(items, maxAgeDays) {
  return items
    .filter((item) => {
      if (!item.title || !item.link) return false;
      const titleText = item.title.toLowerCase();
      if (titleText.includes("opinion:") || titleText.includes("sponsored")) return false;
      if (item.pubDate) {
        const ts = new Date(item.pubDate).getTime();
        if (!Number.isNaN(ts)) {
          const ageMs = Date.now() - ts;
          if (ageMs > 1000 * 60 * 60 * 24 * maxAgeDays) return false;
        }
      }
      return true;
    })
    .sort((a, b) => Number(isPreferredSource(b.source)) - Number(isPreferredSource(a.source)));
}

async function fetchCategoryNews(category, requestId) {
  const queryCandidates = [categoryToQuery(category), ...categoryFallbackQueries(category)];
  const seenLinks = new Set();
  const collected = [];
  let attempt = 0;

  for (const query of queryCandidates) {
    attempt += 1;
    const url = makeGoogleNewsRssUrl(query);
    const response = await fetch(url, {
      headers: { "User-Agent": "microlearning-email-app/1.0" },
    });
    if (!response.ok) {
      console.warn(`${LOG_PREFIX} [${requestId}] feed request failed category=${category} attempt=${attempt} status=${response.status}`);
      continue;
    }

    const xml = await response.text();
    const parsed = parseRssItems(xml);
    const maxAgeDays = category === "M&A" || category === "Politics" ? 10 : 7;
    const filtered = filterAndSortNewsItems(parsed, maxAgeDays);
    for (const item of filtered) {
      if (seenLinks.has(item.link)) continue;
      seenLinks.add(item.link);
      collected.push(item);
    }
    if (collected.length >= 6) break;
  }

  return collected;
}

async function buildDigestCards(payload, requestId) {
  const selected = payload.categories || [];
  const fallback = ["Business news", "Tech news", "Stock markets"];
  const plan = readingPlan(payload.readingTime || "5 minutes");
  const keys = (selected.length > 0 ? selected : fallback).slice(0, plan.maxCategories);
  const teaserHeadlines = [];
  const sections = await Promise.all(
    keys.map(async (category, categoryIdx) => {
      try {
        const rawItems = await fetchCategoryNews(category, requestId);
        const seen = new Set();
        const items = rawItems.filter((item) => {
          const dedupeKey = cleanHeadline(item.title).toLowerCase().replace(/[^a-z0-9 ]/g, "").slice(0, 90);
          if (seen.has(dedupeKey)) return false;
          seen.add(dedupeKey);
          return true;
        }).slice(0, plan.maxItemsPerCategory);

        const meta = categoryMeta(category);
        if (items.length === 0) {
          return `
            <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:12px 0;background:#ffffff;">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <span style="font-size:16px;">${meta.icon}</span>
                <span style="display:inline-block;padding:3px 8px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:11px;font-weight:700;letter-spacing:.02em;">${meta.badge}</span>
              </div>
              <h3 style="margin:0 0 10px 0;font-size:20px;line-height:1.35;color:#0f172a;">${category}</h3>
              <p style="margin:0;color:#475569;">No fresh headlines found for this category right now.</p>
            </div>
          `;
        }

        const cards = items
          .map((item, itemIdx) => {
            const sentences = splitSentences(item.description);
            const headline = truncate(cleanHeadline(item.title), 120);
            const happened = truncate(
              sentences[0] || "What happened: Early reporting points to a concrete shift with operational consequences.",
              210,
            );
            const importance = truncate(
              buildImportanceLine(category, item.title, item.description),
              210,
            );
            const watchNext = truncate(
              buildWatchNext(category, item.title, item.description),
              210,
            );
            const extraContext = truncate(
              sentences[2] ||
                "The next useful signal will likely come from follow-on disclosures, not first-day headlines.",
              260,
            );
            const background = truncate(
              sentences[3] || "Background: This development sits on top of a longer trend that has been building for several quarters.",
              220,
            );
            const implication = truncate(
              sentences[4] || "Implication: Teams in this space may need to revisit assumptions on timing, pricing, and competitive response.",
              220,
            );
            const sourceDate = [item.source || "", formatRelativeContext(item.pubDate) !== "Current developments" ? formatRelativeContext(item.pubDate) : ""]
              .filter(Boolean)
              .join(" • ");
            const deepDiveLines = [
              extraContext,
              background.replace(/^Background:\s*/i, ""),
              implication.replace(/^Implication:\s*/i, ""),
              truncate(sentences[5] || "Deal participants are now testing assumptions on financing, execution speed, and integration risk.", 210),
              truncate(sentences[6] || "Near-term pricing reaction may diverge from medium-term earnings implications.", 210),
              truncate(sentences[7] || "Follow-up disclosures are likely to clarify which parts of this move are durable versus tactical.", 210),
              truncate(sentences[8] || "Cross-sector spillovers are possible if peers respond with similar strategic moves.", 210),
              truncate(sentences[9] || "Monitoring management commentary over the next 1-2 reporting cycles should sharpen signal from noise.", 210),
            ].filter(Boolean).slice(0, 9);
            return `
              <div style="border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:0 0 12px 0;background:#ffffff;">
                <h4 style="margin:0 0 8px 0;font-size:18px;line-height:1.35;color:#0f172a;">${headline}</h4>
                ${sourceDate ? `<p style="margin:0 0 10px 0;font-size:12px;color:#64748b;">${sourceDate}</p>` : ""}
                <p style="margin:0 0 6px 0;color:#334155;line-height:1.5;"><strong>What happened:</strong> ${happened}</p>
                <p style="margin:0 0 6px 0;color:#334155;line-height:1.5;">${importance}</p>
                <p style="margin:0 0 10px 0;color:#334155;line-height:1.5;">${watchNext}</p>
                <p style="margin:0 0 6px 0;color:#334155;line-height:1.5;"><strong>Background:</strong> ${deepDiveLines[1] || deepDiveLines[0]}</p>
                <p style="margin:0 0 10px 0;color:#334155;line-height:1.5;"><strong>Implication:</strong> ${deepDiveLines[2] || deepDiveLines[1] || deepDiveLines[0]}</p>
                <p style="margin:0;">
                  <a href="${item.link}" target="_blank" rel="noreferrer" style="display:inline-block;background:#3345ba;color:#ffffff;text-decoration:none;font-weight:700;font-size:12px;padding:7px 10px;border-radius:8px;">Go deeper</a>
                </p>
              </div>
            `;
          })
          .join("");

        items.slice(0, 1).forEach((item) => {
          const teaser = cleanHeadline(item.title);
          if (teaser) teaserHeadlines.push(teaser);
        });

        return `
          <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:12px 0;background:#ffffff;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <span style="font-size:16px;">${meta.icon}</span>
              <span style="display:inline-block;padding:3px 8px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:11px;font-weight:700;letter-spacing:.02em;">${meta.badge}</span>
            </div>
            <h3 style="margin:0 0 8px 0;font-size:21px;line-height:1.3;color:#0f172a;">${category}</h3>
            <div style="margin:0 0 12px 0;padding:10px 12px;border-left:3px solid #6366f1;background:#f8fafc;color:#334155;font-size:14px;line-height:1.5;">
              <strong>Big idea:</strong> ${meta.bigIdea}
            </div>
            ${cards}
          </div>
        `;
      } catch (error) {
        console.warn(
          `${LOG_PREFIX} [${requestId}] news fetch fallback for "${category}": ${error instanceof Error ? error.message : "unknown"}`,
        );
        return `
          <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:12px 0;background:#ffffff;">
            <h3 style="margin:0 0 10px 0;font-size:20px;line-height:1.35;color:#0f172a;">${category}</h3>
            <p style="margin:0;color:#334155;line-height:1.45;">Feed lookup failed for this category just now. Retry shortly for a fresh briefing.</p>
          </div>
        `;
      }
    }),
  );

  return { cardsHtml: sections.join(""), deepDiveHtml: "", teaserHeadlines };
}

async function buildDigestEmailHtml(payload, requestId) {
  const specificDays = payload.frequency === "Specific days" ? payload.specificDays.join(", ") : "N/A";
  const digest = await buildDigestCards(payload, requestId);
  const subject = buildDigestSubject(payload, digest.teaserHeadlines);

  const html = `
    <div style="margin:0;padding:20px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
      <div style="max-width:700px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:20px;box-sizing:border-box;">
        <h2 style="margin:0 0 8px 0;line-height:1.25;font-size:28px;">Today's microlearning digest</h2>
        <p style="margin:0 0 14px 0;color:#475569;line-height:1.55;font-size:14px;">A sharp briefing designed for busy readers: what happened, why it matters, and what to watch next.</p>
        ${digest.cardsHtml}
        ${digest.deepDiveHtml}
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
        <p style="margin:0 0 6px 0;font-size:14px;"><strong>Your schedule</strong></p>
        <ul style="margin:0;padding-left:18px;color:#334155;line-height:1.55;">
          <li><strong>Frequency:</strong> ${payload.frequency}</li>
          <li><strong>Specific days:</strong> ${specificDays}</li>
          <li><strong>Preferred delivery time:</strong> ${payload.preferredTime}</li>
          <li><strong>Reading time:</strong> ${payload.readingTime || "5 minutes"}</li>
        </ul>
      </div>
    </div>
  `;

  return { html, subject };
}

async function loadSubscribers() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  let existing = [];
  try {
    const current = await fs.readFile(DB_FILE, "utf-8");
    existing = JSON.parse(current);
    if (!Array.isArray(existing)) existing = [];
  } catch {
    existing = [];
  }
  return existing;
}

async function writeSubscribers(subscribers) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(subscribers, null, 2), "utf-8");
}

function weekdayName(date) {
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

function getSlotKeysForDate(subscription, date) {
  const preferred = subscription.preferredTime || "08:00";
  const [hoursText, minutesText] = preferred.split(":");
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  const pad = (n) => String(n).padStart(2, "0");

  const firstSlot = `${pad(hours)}:${pad(minutes)}`;
  if (subscription.frequency !== "Twice daily") return [firstSlot];

  const secondHour = (hours + 12) % 24;
  const secondSlot = `${pad(secondHour)}:${pad(minutes)}`;
  return [firstSlot, secondSlot];
}

function shouldSendToday(subscription, now) {
  const frequency = subscription.frequency;
  if (frequency === "Daily" || frequency === "Twice daily") return true;
  if (frequency === "Specific days") {
    const selectedDays = Array.isArray(subscription.specificDays) ? subscription.specificDays : [];
    return selectedDays.includes(weekdayName(now));
  }
  if (frequency === "Weekly") {
    const weeklyDay = subscription.weeklyDay || weekdayName(new Date(subscription.createdAt || Date.now()));
    return weeklyDay === weekdayName(now);
  }
  return false;
}

function buildSlotKey(now) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function isSubscriptionDueNow(subscription, now) {
  if (!shouldSendToday(subscription, now)) return false;
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const validSlots = getSlotKeysForDate(subscription, now);
  return validSlots.includes(nowTime);
}

function getNextDueTime(subscription, fromDate = new Date()) {
  const base = new Date(fromDate);
  base.setSeconds(0, 0);

  // Search up to 14 days ahead to cover weekly schedules.
  for (let dayOffset = 0; dayOffset < 14; dayOffset += 1) {
    const candidateDay = new Date(base);
    candidateDay.setDate(base.getDate() + dayOffset);

    if (!shouldSendToday(subscription, candidateDay)) continue;

    const slots = getSlotKeysForDate(subscription, candidateDay);
    for (const slot of slots) {
      const [h, m] = slot.split(":").map((v) => Number(v));
      const candidate = new Date(candidateDay);
      candidate.setHours(h, m, 0, 0);
      if (candidate >= base) return candidate;
    }
  }

  return null;
}

async function sendDigestEmail(subscription, requestId) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.FROM_EMAIL;
  if (!resendApiKey || !fromEmail) {
    throw new Error("Server missing RESEND_API_KEY or FROM_EMAIL configuration.");
  }

  const resend = new Resend(resendApiKey);
  const digestContent = await buildDigestEmailHtml(subscription, requestId);
  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to: [subscription.email],
    subject: digestContent.subject,
    html: digestContent.html,
  });

  if (error) {
    throw new Error(error.message || "Email provider failed.");
  }

  return data?.id || null;
}

async function saveSubscription(payload) {
  const existing = await loadSubscribers();

  const record = {
    ...payload,
    readingTime: payload.readingTime || "5 minutes",
    preferredTime: payload.preferredTime || "08:00",
    sendImmediately: Boolean(payload.sendImmediately),
    weeklyDay: payload.weeklyDay || weekdayName(new Date()),
    updatedAt: new Date().toISOString(),
  };

  const index = existing.findIndex((item) => String(item.email).toLowerCase() === String(record.email).toLowerCase());
  if (index >= 0) {
    record.createdAt = existing[index].createdAt || existing[index].updatedAt || record.updatedAt;
    record.lastSentAt = existing[index].lastSentAt || null;
    record.lastSentKey = existing[index].lastSentKey || null;
    record.lastProviderMessageId = existing[index].lastProviderMessageId || null;
    record.sendCount = Number(existing[index].sendCount || 0);
    existing[index] = record;
  } else {
    record.createdAt = record.updatedAt;
    record.lastSentAt = null;
    record.lastSentKey = null;
    record.lastProviderMessageId = null;
    record.sendCount = 0;
    existing.push(record);
  }

  await writeSubscribers(existing);
  return record;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "microlearning-email-api" });
});

app.get("/api/scheduler/status", async (_req, res) => {
  const now = new Date();
  const subscribers = await loadSubscribers();

  const status = subscribers.map((subscription) => {
    const nextDue = getNextDueTime(subscription, now);
    return {
      email: subscription.email,
      frequency: subscription.frequency,
      preferredTime: subscription.preferredTime,
      specificDays: subscription.specificDays || [],
      weeklyDay: subscription.weeklyDay || null,
      sendCount: Number(subscription.sendCount || 0),
      lastSentAt: subscription.lastSentAt || null,
      lastProviderMessageId: subscription.lastProviderMessageId || null,
      nextDueAt: nextDue ? nextDue.toISOString() : null,
      dueNow: isSubscriptionDueNow(subscription, now),
    };
  });

  res.json({
    ok: true,
    now: now.toISOString(),
    schedulerIntervalSeconds: SCHEDULER_INTERVAL_MS / 1000,
    totalSubscribers: status.length,
    subscribers: status,
  });
});

async function runSchedulerTick() {
  if (schedulerTickActive) return;
  schedulerTickActive = true;
  const now = new Date();
  const tickKey = buildSlotKey(now);
  const requestId = `sched_${Date.now().toString(36)}`;

  try {
    const subscribers = await loadSubscribers();
    if (subscribers.length === 0) return;

    for (const subscription of subscribers) {
      const email = String(subscription.email || "unknown");
      if (!isSubscriptionDueNow(subscription, now)) continue;
      if (subscription.lastSentKey === tickKey) continue;

      try {
        const providerMessageId = await sendDigestEmail(subscription, requestId);
        subscription.lastSentAt = now.toISOString();
        subscription.lastSentKey = tickKey;
        subscription.lastProviderMessageId = providerMessageId;
        subscription.sendCount = Number(subscription.sendCount || 0) + 1;
        subscription.updatedAt = new Date().toISOString();
        console.log(`${LOG_PREFIX} [${requestId}] scheduled send success email=${email} providerMessageId=${providerMessageId || "none"}`);
      } catch (error) {
        console.error(
          `${LOG_PREFIX} [${requestId}] scheduled send failed email=${email} error=${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }

    await writeSubscribers(subscribers);
  } catch (error) {
    console.error(`${LOG_PREFIX} [${requestId}] scheduler tick failed: ${error instanceof Error ? error.message : "unknown"}`);
  } finally {
    schedulerTickActive = false;
  }
}

app.post("/api/subscribe", async (req, res) => {
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const safeEmail = typeof req.body?.email === "string" ? req.body.email : "unknown";
  const sendImmediatelyRequested = Boolean(req.body?.sendImmediately);
  console.log(
    `${LOG_PREFIX} [${requestId}] subscribe received email=${safeEmail} sendImmediately=${sendImmediatelyRequested}`,
  );

  const errors = validatePayload(req.body);
  if (errors.length > 0) {
    console.warn(`${LOG_PREFIX} [${requestId}] validation failed: ${errors.join(" | ")}`);
    return res.status(400).json({ ok: false, error: errors.join(" ") });
  }

  const saved = await saveSubscription(req.body);
  const sendImmediately = Boolean(req.body.sendImmediately);

  let emailSent = false;
  let providerMessageId = null;

  if (sendImmediately) {
    console.log(`${LOG_PREFIX} [${requestId}] immediate send requested; preparing provider call`);
    try {
      providerMessageId = await sendDigestEmail(saved, requestId);
      emailSent = true;
      console.log(`${LOG_PREFIX} [${requestId}] email sent providerMessageId=${providerMessageId || "none"}`);

      const allSubscribers = await loadSubscribers();
      const slotKey = buildSlotKey(new Date());
      const index = allSubscribers.findIndex((item) => String(item.email).toLowerCase() === String(saved.email).toLowerCase());
      if (index >= 0) {
        allSubscribers[index].lastSentAt = new Date().toISOString();
        allSubscribers[index].lastSentKey = slotKey;
        allSubscribers[index].lastProviderMessageId = providerMessageId;
        allSubscribers[index].sendCount = Number(allSubscribers[index].sendCount || 0) + 1;
        allSubscribers[index].updatedAt = new Date().toISOString();
        await writeSubscribers(allSubscribers);
      }
    } catch (error) {
      console.error(
        `${LOG_PREFIX} [${requestId}] provider exception: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : "Unexpected provider error.",
      });
    }
  } else {
    console.log(`${LOG_PREFIX} [${requestId}] immediate send skipped by user preference`);
  }

  console.log(`${LOG_PREFIX} [${requestId}] subscribe completed emailSent=${emailSent}`);
  return res.json({
    ok: true,
    saved: true,
    emailSent,
    providerMessageId,
  });
});

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  console.log(`${LOG_PREFIX} scheduler started (checks every ${SCHEDULER_INTERVAL_MS / 1000}s)`);
  runSchedulerTick();
  setInterval(runSchedulerTick, SCHEDULER_INTERVAL_MS);
});
