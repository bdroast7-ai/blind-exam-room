# Blind Exam Room

Blind Exam Room turns study notes into private multiple-choice exams that friends can take together. Questions and answers stay hidden from players while an exam is running; results and explanations are available after it finishes.

## Features

- Create an exam from uploaded study pages (PDFs or images).
- Generate Bangla or English MCQs from the uploaded material with OpenRouter.
- Invite friends to join using an exam code.
- Take timed exams with configurable negative marking.
- Review scores, explanations, subject performance, and weak-topic profiles.

## Requirements

- Node.js and npm
- PostgreSQL
- An OpenRouter API key for AI question generation

## Local setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/bdroast7-ai/blind-exam-room.git
   cd blind-exam-room
   npm install
   ```

2. Create a `.env.local` file in the project root:

   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
   OPENROUTER_API_KEY=your_openrouter_api_key
   # Optional: defaults to nvidia/nemotron-3.5-super-vl:free
   OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
   ```

   Replace the database connection string and API key with your own values. Keep `.env.local` private; never commit secrets.

3. Create or update the database tables from the Drizzle schema:

   ```bash
   npx drizzle-kit push
   ```

   The shared rate-limit table is created automatically on the first API request. You can also pre-create it by applying `drizzle/0001_rate_limits.sql` to PostgreSQL. This table is used by the API rate limiter across serverless instances.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript types |
| `npx drizzle-kit push` | Apply the Drizzle schema to PostgreSQL |

## Health check

The `GET /api/health` endpoint runs a simple database connectivity check. It returns `{ "ok": true }` when the database query succeeds and an HTTP 500 response otherwise.

## Notes

- AI question generation requires a valid OpenRouter API key and a model that supports the request's PDF/image inputs.
- The selected model can be changed with `OPENROUTER_MODEL`.
- Use a separate development database rather than a production database when experimenting with schema changes.
- AI generation failures now return an error instead of silently substituting sample questions. Sample questions are used only when the host explicitly selects sample mode.
- OpenRouter model failover uses free models by default (`google/gemma-4-26b-a4b-it:free`, then `openrouter/free`). Override the ordered fallback list with `OPENROUTER_FALLBACK_MODELS` (comma-separated model IDs); only use paid model IDs if you intentionally accept their cost.
- Existing participant sessions must use their original token. A display name alone can no longer recover another participant session.
- The API uses PostgreSQL-backed rate limits shared across serverless instances; the table is initialized automatically if it does not yet exist.
- Public name-based profile pages are temporarily disabled because display names are not a secure identity. Cross-exam history will return after account-bound identity is implemented.
