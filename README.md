# DawaiSunao

**Voice-First Medication Adherence Assistant for Elderly Indians & Their Caregivers**  
*Build for Bharat Hackathon – Round 2 Submission*

> **Demonstration Prototype Notice:** DawaiSunao is a working demonstration prototype. Voice calls, telephony callbacks, and WhatsApp caregiver notifications are simulated in-browser, and data is persisted locally in browser `LocalStorage`. It is not a certified medical device and does not prescribe medicines or modify dosages.

---

## Core Capabilities

1. **Caregiver Dashboard (`/`)**
   - Displays active senior profile, preferred voice language (`en-IN`, `hi-IN`, `ta-IN`), today's adherence summary, chronological medication schedule, upcoming reminders, caregiver notifications, and urgent health-concern banners.
   - Pre-seeded with realistic demonstration data (`Lakshmi Narayanan` / `"Amma"`, `Metformin 500mg`, `Amlodipine 5mg`, `Atorvastatin 10mg`, plus an unverified `Cholecalciferol 60,000 IU` draft).

2. **Medication Setup & Verification (`/setup`)**
   - Register new senior profiles with spoken greeting name, age, preferred voice language, and caregiver phone number.
   - Add medications with dosage, `HH:MM` schedule, meal relation (`before_food`, `after_food`, `no_meal_relation`), caregiver-confirmed visual description (e.g., tablet color/strip), and mandatory **Caregiver Verification** gate.
   - **Safety Gate:** Unverified entries remain drafts and cannot activate reminders.
   - **Optional Prescription Draft Helper:** Parses pasted prescription text into unverified form drafts via `/api/prescription-draft` (uses `gemini-3.8-flash` when `GEMINI_API_KEY` or `API_KEY` is configured on the server; falls back deterministically offline with zero keys).

3. **Senior Voice Interface & Simulated Call (`/senior`)**
   - Senior-first high-contrast UI with extra-large text, oversized microphone button, accessible listening waveform indicator, and one-tap language pills (`English (India)`, `हिन्दी`, `தமிழ்`).
   - Speaks reminders slowly (~`0.8x` rate) via Browser `SpeechSynthesis` and listens via Browser Web `SpeechRecognition` with graceful error handling and large tactile fallback buttons + text utterance testing + evaluator scenario buttons.

4. **Deterministic Adherence Engine & Caregiver Alerts (`/alerts`)**
   - Classifies `TAKEN`, `DELAYED`, `HEALTH_CONCERN`, and `UNCONFIRMED` across Hindi, Tamil, Indian English, and Hinglish without requiring any external API key.
   - **Health Concern Precedence:** Symptom reports (e.g., `"Haan le li par chakkar aa raha hai"` or `"சாப்பிட்டேன் ஆனா தலை சுத்துது"`) strictly override positive confirmation and dispatch a high-priority caregiver alert with non-diagnostic care guidance and a one-tap `tel:` call button.
   - **Delay Preservation:** `DELAYED` responses record the event while keeping the original prescribed schedule and dosage unchanged.
   - **Duplicate Confirmation Guard:** Repeat `TAKEN` confirmations for the same reminder/day do not create duplicate adherence events.
   - **Two-Callback Escalation:** Two unanswered or unconfirmed attempts trigger a high-priority caregiver escalation alert and simulated WhatsApp notification log.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, `output: 'standalone'`), React 19, TypeScript
- **Styling & Icons:** Tailwind CSS v3.4, `lucide-react`
- **Voice & Persistence:** Browser Web Speech API (`SpeechRecognition` + `SpeechSynthesis`), `LocalStorage`
- **Testing:** Vitest, Testing Library, Playwright Core (headless Chromium E2E)
- **Containerization:** Docker & Docker Compose (multi-stage `node:22-alpine`)

---

## Running Locally (No `.env` or API Keys Required)

### Prerequisites
- Node.js 20+ (tested on `v22.15.1`) and npm 10+

### Install, Build, and Start
```bash
npm install
npm run build
npm run start
```
Open [http://localhost:3000](http://localhost:3000).

### Development Mode
```bash
npm run dev
```

### Optional Environment Variables
DawaiSunao runs completely deterministically with **no `.env` file**.  
If you want optional AI-assisted prescription note drafting (`gemini-3.8-flash`), copy `.env.example` to `.env` and add `GEMINI_API_KEY` (or `API_KEY`):
```bash
cp .env.example .env
```

---

## Running Automated Tests

```bash
# TypeScript check, ESLint check, and Vitest unit + integration + UI tests
npm run typecheck
npm run lint
npm test

# Production build + headless Chromium E2E verification (start server first)
npm run build
npm run start
# In a second terminal:
npm run test:e2e
```

---

## Running with Docker Compose

No `.env` file or secret keys are required; `.dockerignore` excludes local `.env` files.

```bash
docker compose config
docker compose up --build
```
The application is exposed on [http://localhost:3000](http://localhost:3000) with a container healthcheck at `/api/health`.
