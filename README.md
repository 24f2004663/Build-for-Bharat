# DawaiSunao – Medication Adherence Through Voice

**A voice-first medication adherence system designed to help elderly people in India manage their daily medicines with less dependence on reading, typing, or navigating complicated applications.**

**Live Demo:-  ** <https://dawaisunao.vercel.app/>

---

## The Problem

For many elderly people, especially those with limited literacy or difficulty using smartphones, remembering and taking medicines on time can be challenging.

Traditional medication reminder applications rely heavily on text, notifications, and manual interaction. These approaches are not always accessible to seniors who are more comfortable speaking in their native language.

Missed doses, delayed medication and unnoticed health concerns can also create anxiety for family members who cannot always be physically present.

## Our Solution

DawaiSunao makes medication reminders conversational.

Instead of expecting seniors to navigate an application, it uses simple voice interactions to remind them about their medicines, understand their responses, and keep caregivers informed.

The goal is simple: **medication management should be accessible through conversation, not complicated interfaces.**

## Key Features

### 1. Voice-First Interaction
- Designed around natural spoken conversations.
- Supports English, Hindi, Tamil and Hinglish interaction scenarios.
- Uses browser speech capabilities for speech input and audio output.
- Large, accessible controls for elderly users.

### 2. Prescription Assistance & Vision OCR
- **Photo Vision OCR:** Ingests printed and handwritten doctor prescription sheets via drag-and-drop or camera photo upload.
- **AI-Assisted Extraction:** Uses Google Gemini Multimodal Vision API to parse complex clinical handwriting, drug strengths, timings, and meal relations.
- **Deterministic Offline Fallback:** Operates safely in zero-key offline environments with built-in realistic clinical presets (Diabetic polypharmacy & Cardiology regimens).
- Recognises common prescription abbreviations such as OD, BD, TDS, HS, PC and AC.
- Produces structured medication schedules for caregiver review.
- Keeps AI-generated medication information unverified until caregiver confirmation.

### 3. Medication Reminders
- Displays medication schedules and upcoming reminders.
- Uses simple descriptions to help seniors identify their medicines.
- Supports medication confirmation and delayed responses.

### 4. Intelligent Response Recognition

DawaiSunao recognises four important response categories:

| Intent | Meaning |
|---|---|
| TAKEN | Medication confirmed as taken |
| DELAYED | Patient intends to take it later |
| HEALTH_CONCERN | Patient reports a health concern |
| UNCONFIRMED | Response is unclear or unavailable |

Health concerns take priority over positive medication confirmations.

### 5. Caregiver Monitoring
- Medication adherence ledger.
- Pending and missed medication states.
- Caregiver alert dashboard.
- Priority escalation for health concerns and repeated unanswered reminders.
- One-tap caregiver calling interface.

---

## How It Works

1. **Caregiver Setup:** A family member registers the senior and adds their medication schedule.
2. **Medication Verification:** The caregiver reviews and verifies the medication information.
3. **Voice Reminder:** The senior receives a simple medication reminder.
4. **Spoken Response:** The senior responds naturally, for example, "Haan, le li" or "Baad mein loongi."
5. **Intent Recognition:** DawaiSunao classifies the response into an appropriate category.
6. **Adherence Update:** The medication ledger reflects the recorded event.
7. **Caregiver Escalation:** Health concerns and repeated unanswered reminders generate priority alerts.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| AI Integration | Google Gemini API |
| Speech Interaction | Browser Web Speech APIs |
| Intent Recognition | Deterministic response classification |
| Data Persistence | Browser LocalStorage (prototype) |
| Deployment | Vercel |
| Version Control | GitHub |

*The exact capabilities available depend on browser support and configured external services.*

## Architecture Overview

```text
        CAREGIVER
            |
            v
     Medication Setup
            |
            v
   Medication Verification
            |
            v
     DawaiSunao System
            |
            v
    Voice Reminder Interface
            |
            v
     Senior's Response
            |
            v
     Intent Recognition
            |
     +------+------+
     |      |      |
   TAKEN  DELAYED  HEALTH CONCERN
     |      |      |
     v      v      v
   Ledger  Ledger  Priority Alert
     |      |      |
     +------+------+
            |
            v
      Caregiver Dashboard
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- Git
- Google Gemini API key (optional, for AI-assisted prescription functionality)

### Installation

Clone the repository:

```bash
git clone <repository-url>
```

Navigate into the project:

```bash
cd DawaiSunao
```

Install dependencies:

```bash
npm ci
```

### Environment Configuration

Create a `.env.local` file in the project root.

Add the Gemini API key using the exact server-side environment variable expected by the application.

For example:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Never expose API credentials through client-side environment variables or commit `.env.local` to GitHub.

### Run Locally

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### Production Build

```bash
npm run build
npm start
```

---

## Project Structure

```text
DawaiSunao/
│
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── setup/
│   │   ├── senior/
│   │   ├── alerts/
│   │   └── api/
│   │
│   ├── components/
│   ├── lib/
│   ├── context/
│   └── types/
│
├── scripts/
├── public/
├── package.json
├── package-lock.json
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

*Directory names may vary slightly with the current implementation.*

## Current Prototype Scope

DawaiSunao is a working prototype demonstrating the core medication adherence workflow.

The following distinctions are important:

- Medication reminders and adherence interactions are demonstrated through the application.
- Browser speech capabilities depend on device and browser support.
- Automated PSTN calls and actual WhatsApp message delivery require external service integrations and are not represented as live delivery in the prototype.
- Prescription parsing is an assistance feature, not a substitute for pharmacist or caregiver verification.
- Browser LocalStorage is suitable for a local demonstration but is not a production-grade, synchronised patient database.

## Future Roadmap

- Real-time multilingual speech processing.
- Reliable outbound telephony integration.
- WhatsApp Business API integration for caregiver notifications.
- Secure cloud-based patient and medication storage.
- Synchronisation across caregiver and patient devices.
- Improved prescription recognition and medication verification.
- Pilot deployment with elderly users and their families.

## Impact

DawaiSunao aims to make everyday medication management easier for elderly people while giving family caregivers better visibility into medication adherence and reported concerns.

Success will be measured through:
- Medication adherence rates.
- Reduction in missed or unconfirmed reminders.
- Successful voice interaction rates.
- Caregiver response times.
- Feedback from elderly users and caregivers.

## Built For

**Build for Bharat – Scaler × Wispr Flow Hackathon**

Healthcare Access

---

**DawaiSunao**

*Because remembering your medicine should be as simple as having a conversation.*
