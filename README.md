# InterviewGenius AI

**Prepare Smarter. Interview Better. Get Hired.**

InterviewGenius AI is a full-stack AI-powered interview preparation platform built with React, TypeScript, Tailwind CSS, Express.js, Google Gemini (`@google/genai`), Firebase Authentication, and Cloud Firestore.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts, jsPDF.
- **Backend**: Node.js + Express (`server.ts`, `server/routes/*`, `server/services/geminiService.ts`, `server/middleware/*`) serving REST endpoints and Vite/static assets.
- **AI Engine**: Server-side `@google/genai` (`gemini-4-hydrogen`) using structured JSON schemas for adaptive question generation, rubric-based answer evaluation, post-interview reports, and personalized improvement plans.
- **Database & Auth**: Firebase Authentication (Email/Password, Password Reset, Google Sign-In) and Cloud Firestore with hardened security rules (`firestore.rules`).

## Project Structure

```
├── server.ts                        # Express server entry point (dev & Cloud Run prod)
├── server/
│   ├── middleware/
│   │   ├── auth.ts                  # Firebase ID token verification
│   │   └── rateLimit.ts             # API & AI endpoint rate limiting
│   ├── routes/
│   │   └── interviewRoutes.ts       # Zod-validated REST API routes
│   └── services/
│       └── geminiService.ts         # Structured Gemini AI generation & evaluation
├── src/
│   ├── components/                  # AppLayout, ProtectedRoute, ConfirmDialog, ErrorBoundary
│   ├── context/                     # AuthContext, ToastContext
│   ├── hooks/                       # useVoiceInterview (Web Speech API + TTS fallback)
│   ├── lib/                         # Firebase SDK initialization & error handling
│   ├── pages/                       # Public & Protected pages (13 pages total)
│   ├── services/                    # apiClient.ts, firestoreService.ts
│   ├── types/                       # Shared TypeScript interfaces
│   └── utils/                       # pdfReport.ts (jsPDF export)
├── firestore.rules                  # Hardened Firestore ownership & schema rules
├── firebase-blueprint.json          # Schema intermediate representation
└── .env.example                     # Required environment variables
```

## Environment Variables

Copy `.env.example` to `.env` for local development (never commit `.env`):

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
PORT=3000
```

## Firebase Authentication Setup

To enable Email/Password registration and login in your Firebase project (`single-gift-q4cnq`):
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select your project and navigate to **Authentication → Sign-in method**.
3. Ensure **Email/Password** (and optionally **Google**) is enabled.

## Local Development

```bash
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

## Production Build & Google Cloud Run Deployment

1. Build the frontend bundle:
   ```bash
   npm run build
   ```
2. Start the production server:
   ```bash
   NODE_ENV=production npm start
   ```
3. On Google Cloud Run:
   - Set environment variable `GEMINI_API_KEY` via Cloud Run Secrets / Env Vars.
   - Set `NODE_ENV=production`.
   - Cloud Run injects `PORT` automatically; `server.ts` binds to `0.0.0.0:$PORT`.
