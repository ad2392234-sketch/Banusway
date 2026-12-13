# DoubtDesk

An AI doubt-solving assistant for coaching institutes in India (JEE / NEET).
Students ask doubts any time, by text or by photo, and get step-by-step answers
from their **own institute's notes**, in English, Hindi or Hinglish, with the
chapter and page cited. When the notes don't cover a doubt, DoubtDesk says
*"I'm not sure - please ask your teacher"* and sends it to the teacher dashboard
instead of guessing. Teachers' answers are saved and reused for similar doubts.

Multi-tenant: any number of institutes, each with completely separate data.

**Stack:** Next.js 15 (App Router) · Supabase (Postgres + pgvector, Auth, Storage) · Claude API (`claude-opus-5-5`) · optional Voyage AI embeddings · Vercel.

---

## Features

| Phase | Feature | Where |
|---|---|---|
| 1 | Institute registration and staff login (owner / teacher) | `/signup`, `/admin/login` |
| 1 | Upload PDF notes and question banks, organised subject › chapter | `/admin/materials` |
| 1 | PDFs → per-page searchable chunks (scanned PDFs are transcribed by Claude) | `src/lib/rag/` |
| 1 | Student login with a batch access code + name + roll number | `/student` |
| 1 | Mobile-first chat: text or photo of a question | `/student/chat` |
| 1 | Grounded answers: cited chapter + page, step by step, student's language, flags instead of guessing | `src/lib/ai/doubt-pipeline.ts` |
| 2 | Flagged / unanswered doubt queue; teachers reply; replies reused for similar doubts | `/admin/doubts`, `/admin/knowledge` |
| 2 | "Most asked topics this week" chart by chapter | `/admin/insights`, overview |
| 2 | Search all doubts by chapter, batch, student (name / roll no.) or words | `/admin/doubts` |
| 3 | Practice tests from the question bank by chapter + difficulty, with answer key | `/admin/tests` |
| 3 | Plan limits (doubts and tests per month) and a usage page for the owner | `/admin/usage` |

## How an answer is made

```
student message (+ photo)
   │
   ├─ 1. Understand (Claude, low effort, structured output)
   │     language (english / hindi / hinglish) · what is being asked (reads the photo)
   │     · English search queries · best-matching chapter
   │
   ├─ 2. Retrieve (Postgres, scoped to the institute)
   │     hybrid search: full-text + vector (if Voyage key set), merged with RRF
   │     over the institute's chunks and its saved teacher answers
   │
   ├─ 3. Answer (Claude, medium effort, structured output)
   │     teacher persona + the institute's own "answer style"; only from sources;
   │     returns covered: true/false + sources used
   │
   └─ 4. Guardrails (code, not prompt)
         not covered, or no valid citation  →  "I'm not sure - please ask your teacher." + flagged
         otherwise                          →  answer + citation chips (subject › chapter · page)
```

Every chunk belongs to exactly one PDF page, so citations are exact.
Hindi/Hinglish doubts still find English notes because step 1 rewrites them into English search queries.
Claude calls use server-side refusal fallback; a safety refusal is flagged to a teacher, not shown as an error.

## Data isolation (multi-tenancy)

- Every table has `institute_id`. The server uses the Supabase service-role key and **every query filters by the institute of the verified session** (staff: Supabase Auth; students: a signed httpOnly cookie).
- Row Level Security is enabled on every table as a second line of defence: with the public anon key nothing is readable except by a signed-in staff member of the same institute. Search functions are not callable by `anon`/`authenticated` at all.
- Storage buckets are private; object paths start with the institute id; files are only served through short-lived signed URLs.

---

## Local setup

Prerequisites: Node 20+, Docker (for local Supabase).

```bash
npm install
```

```bash
npx supabase start
```

`supabase start` prints the local API URL and keys. Copy `.env.example` to `.env.local` and fill it in (locally: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, the printed anon key and service-role key).

```bash
cp .env.example .env.local
```

Apply the schema and seed the demo institute:

```bash
npm run db:reset
```

```bash
npm run seed
```

```bash
npm run dev
```

Open http://localhost:3000.

### Demo logins (after `npm run seed`)

| Who | How |
|---|---|
| Owner | `owner@vidyankur.demo` / `Vidyankur@2027` at `/admin/login` |
| Teacher (Physics) | `physics@vidyankur.demo` / `Vidyankur@2027` |
| Student | `/student`, access code **`VCC-JEE27A`**, any name, any roll number |

Seeded: **Vidyankur Coaching Centre, Nagpur** (Growth plan), batch **JEE 2027 - Batch A**, subject Physics with four chapters. **Laws of Motion** has 6 pages of sample class notes and a 20-question weekly-test question bank (`supabase/seed-data/*.pdf`, generated from `scripts/sample-content.ts` with `npm run sample-pdfs`). The other chapters have no material, so you can see how uncovered doubts get flagged.

Try as a student: *"Sir lift mein weight zyada kyun lagta hai jab wo upar accelerate karti hai?"*, a photo of a Laws of Motion problem, then something outside the notes, such as *"Explain the photoelectric effect"*.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Public anon key (used only for staff sign-in) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Server only.** Never prefix with `NEXT_PUBLIC_` |
| `ANTHROPIC_API_KEY` | yes | Claude API key from the Claude Console |
| `STUDENT_SESSION_SECRET` | yes | Long random string, signs student cookies (`openssl rand -base64 48`) |
| `CLAUDE_MODEL` | no | Default `claude-opus-5-5` |
| `VOYAGE_API_KEY` | no | Turns on semantic (vector) search. Without it, keyword search only |
| `VOYAGE_MODEL` | no | Default `voyage-3.5` (1024 dimensions, matches the schema) |

All keys are read from the environment only; nothing is hard-coded. `.env*` files are git-ignored (except `.env.example`).

If you add `VOYAGE_API_KEY` after uploading material, use **Retry processing** on each PDF (or re-run the seed) so existing chunks get embeddings.

---

## Deploy (Vercel + Supabase)

1. **Create a Supabase project** (region: Mumbai `ap-south-1` is closest for Indian users).
2. **Apply the schema** from this repo:
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
   ```bash
   npx supabase db push
   ```
   This creates all tables, functions, RLS policies and the two private storage buckets.
3. **Auth settings** (Supabase dashboard › Authentication): turn **off** "Allow new users to sign up". Institutes register through `/signup`, which creates accounts with the service-role key, so public sign-up isn't needed.
4. **Import the repo in Vercel** and set the environment variables above (Production and Preview). No other configuration is needed: long-running routes declare their own `maxDuration` (PDF processing 300 s, practice tests 300 s, doubts 120 s). The 300 s limit needs Vercel Fluid Compute (on by default for new projects) or a Pro plan.
5. **Optional: seed the demo institute into production.** With the production values in your shell environment:
   ```bash
   npm run seed:env
   ```
   Or put them in `.env.local` and run `npm run seed`.

---

## Testing

There are three layers. All ran green on the final build of this MVP.

```bash
npm run typecheck && npm run lint && npm test
```

**Unit tests** (`tests/unit/`, Vitest): chunking (page boundaries, header/footer stripping), the answer pipeline's guardrails (flag when not covered, flag uncited answers, reject chapter ids from other institutes, small talk), and the IST billing-month boundary.

**End-to-end browser tests** (`tests/e2e-phase*.mjs`, Playwright) drive the real app against local Supabase: student login on a phone viewport, text and photo doubts, citations, flagging, teacher replies and reuse, search, the topics chart, practice tests, the usage page, owner-only pages and plan limits.

They can run without an Anthropic key using `tests/mock-claude-server.mjs`, a stand-in for the Claude Messages API that speaks the real streaming wire format. The official SDK, structured-output parsing, retrieval and database code all run unchanged; only the model's words are canned. To run them:

```bash
npm run mock:claude
```

In another terminal:

```bash
npm run build && ANTHROPIC_BASE_URL=http://127.0.0.1:4010 ANTHROPIC_API_KEY=test npm start
```

In a third terminal (local Supabase seeded):

```bash
npm run test:e2e
```

The mock proves the plumbing, not answer quality. Before going live, try a few dozen real doubts from Vidyankur's teachers with a real `ANTHROPIC_API_KEY` and have teachers grade the answers, especially Hindi / Hinglish replies and photo doubts.

---

## Project layout

```
src/
  app/
    student/            student login + chat (mobile-first)
    admin/              staff login, server actions
      (dash)/           dashboard pages: doubts, insights, materials, knowledge, tests, usage, batches, settings
    api/ask             answer a doubt (text and/or photo)
    api/student/*       student login / logout / history
    api/admin/*         signed PDF upload, PDF processing, practice tests
  lib/
    ai/                 Claude client, doubt pipeline, practice-test generator
    rag/                PDF text extraction, chunking, embeddings, hybrid retrieval, ingestion
    auth/               staff (Supabase Auth) and student (signed cookie) sessions
    plans.ts            plan limits and monthly usage (IST billing month)
supabase/
  migrations/           schema, search functions, RLS, storage buckets
  seed-data/            demo PDFs
scripts/                seed, sample-PDF generator
tests/                  unit tests, e2e tests, mock Claude API
```

## Known limits and next steps

- **Student identity is light by design** (access code + name + roll number, as asked; no OTP). Anyone with the code who knows a classmate's name and roll number can sign in as them. Add phone OTP before parents see per-student data.
- **No rate limiting** on student login or `/api/ask` beyond the monthly plan limit. Add per-IP and per-student limits (for example Upstash or Vercel KV) before a public launch.
- Plan limits are checked before each doubt, so two doubts submitted at the same instant at the very end of a quota can both go through.
- PDF processing runs inside the request (up to 300 s). Very large PDFs (hundreds of pages, or scans over 100 pages) should move to a background job queue.
- Scanned PDFs are transcribed by Claude, which costs tokens and is shown on the usage page. Text PDFs cost nothing to process (plus Voyage embeddings, if enabled).
- Teachers are notified of flagged doubts only through the dashboard badge. WhatsApp or email alerts are a natural next step.
- **For parents ("using AI"):** not built yet. A simple next step is a weekly parent report per student (doubts asked, topics, tests attempted), using the data already stored.
- Payments for plan upgrades are not included; plans are changed in the `institutes.plan_id` column.
