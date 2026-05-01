# Microlearning Email App

A clean, responsive React + TypeScript + Tailwind app for collecting microlearning email preferences and previewing email content structure.

## Features

- Landing page with premium minimal UI
- Signup flow with required field validation
- Conditional day selector for "Specific days" frequency
- Category multi-select and reading time selector
- Reading-time helper text with default behavior
- Confirmation screen after submit
- Local storage persistence for submitted preferences
- Sample email preview with expandable learning cards

## Local development

1. Install Node.js 18+.
2. Run:
   - `npm install`
   - `npm run dev`

## Real email sending (offline app + API)

The `offline-app.html` now calls a real backend endpoint at `http://localhost:8787/api/subscribe`.

1. Copy `.env.example` to `.env`.
2. Set:
   - `RESEND_API_KEY` from your Resend account
   - `FROM_EMAIL` to a verified sender/domain in Resend
3. Start backend API:
   - `npm run server`
4. Open:
   - `file:///C:/Users/ayush/Desktop/supply-chain-mapper/offline-app.html`
5. Fill the form and click **Let's go**.
   - If `Send me my first learning email immediately` is checked, the API sends a real digest email with topic cards.
   - The UI status now reflects API success/failure.
   - Preferred delivery time is saved for future recurring sends.
6. Keep `npm run server` running for scheduled sends.
   - `Daily`: sends at preferred time
   - `Twice daily`: sends at preferred time and 12 hours later
   - `Specific days`: sends at preferred time on selected weekdays
   - `Weekly`: sends at preferred time on your signup weekday
7. Digest quality controls now include:
   - editorial framing (`What happened`, `Why it matters`, `Watch next`)
   - category-level "Big idea" summaries
   - reading-time based item limits (5/10/15 minutes)
   - source prioritization + duplicate filtering + recency preference

### API routes

- `GET /api/health`
- `POST /api/subscribe`
- `GET /api/scheduler/status` (shows next due send and last-send metadata)

## Components

- `SignupForm`
- `CategorySelector`
- `FrequencySelector`
- `ReadingTimeSelector`
- `EmailPreview`
- `LearningCard`
- `ConfirmationSummary`

## Future backend integration points

- Replace localStorage save in `src/App.tsx` with API call on submit
- Add loading/error states inside `SignupForm`
- Trigger transactional email or queue workflow from backend
