# StepUp Maths

An early-warning and adaptive practice app for first-year Introductory Mathematics, built from the AI 001 Coursework 2 proposal (Group 52) at Victoria University. Live at https://stepup-maths.vercel.app.

## What it does

- **Students:** consent and a study-habits survey, a 12-question diagnostic, practice in rounds of 8 that adapt to their level, progress charts, a weekly check with reasons they can appeal, and a Socratic AI tutor that gives hints rather than answers.
- **Lecturers:** class overview with each student's weekly check and reasons, a student page with mastery by topic and a record of support given, a concept heatmap, support alerts from tutor use, and appeals.
- **Admins:** topics, question bank, users and roles, pseudonymised CSV exports, and pilot feedback.

## How it works

- **Mastery:** Bayesian Knowledge Tracing per topic, updated on the server in `answer_question` so students cannot read answers or set their own scores.
- **Early warning:** transparent rules (`private.compute_risk`, version `rules-v1`) give one of Safe, Needs Practice, At Risk of Conceptual Struggle or No recent data, always with plain-language reasons. Runs every Monday 08:00 EAT (pg_cron) and on demand.
- **AI tutor:** Supabase Edge Function `supabase/functions/tutor` calls Google Gemini. Only counts are stored (`tutor_log`), never message text. 40 messages a day per student.
- **Privacy:** row-level security on every table; lecturers see only students in their modules. Students can stop tracking, download their data and delete their learning data (Uganda Data Protection and Privacy Act, 2019).

## Stack

React + Vite, Supabase (Postgres, Auth, Edge Functions, pg_cron), deployed on Vercel from `main`.

## Running locally

```bash
npm install
cp .env.example .env   # add VITE_SUPABASE_URL and VITE_SUPABASE_KEY
npm run dev
```

The tutor needs the Edge Function secret `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, `GEMINI_BACKUP_MODEL`, `GEMINI_THINKING`).

## Roles

New accounts are students. An admin sets lecturer and admin roles on the Users & Roles page and links lecturers to the modules they teach.
