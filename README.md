# DocuMind AI Workspace

A full-stack, type-safe AI document workspace built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **PostgreSQL + Prisma ORM**, and the **Google Gemini API**.

- **Vercel Project:** https://vercel.com/pavan-bdc6/documind-ai
- **GitHub Repository:** https://github.com/pavankumarbandikallu2001/documind-ai-workspace

---

## Features

- **Responsive 2-Column SaaS Workspace**: Fixed `260px` sidebar for saved documents on desktop (`>= 768px`) that stacks vertically on mobile screens (`< 768px`).
- **Cloud Persistence (PostgreSQL + Prisma 7)**: Create, edit, and delete documents stored in a cloud PostgreSQL database (Supabase or Neon) across devices.
- **Live Search Filter**: Real-time, case-insensitive search filtering across document titles and content.
- **DocuMind AI Assistant (`/api/ai`)**:
  - **Summarize Document**: 1-click concise summary with key takeaways powered by Google Gemini (`gemini-3.8-flash`).
  - **Ask AI**: Ask natural-language questions grounded in the active document's title and content.
- **Clean Empty & Validation States**: Friendly empty state (`"No documents found. Create your first note."`), inline validation, and zero console errors.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL (Supabase / Neon) |
| ORM | Prisma 7 (`@prisma/adapter-pg`) |
| AI | Google Gemini API (`@google/genai`) |
| Deployment | Vercel |

---

## Architecture & API Routes

- `GET /api/documents` — Fetch all documents ordered by newest first (supports `?q=` search query).
- `POST /api/documents` — Create a new document in PostgreSQL.
- `PATCH /api/documents/[id]` — Update an existing document's title and content.
- `DELETE /api/documents/[id]` — Delete a document by ID.
- `POST /api/ai` — Summarize or answer questions about the current document using Google Gemini.

---

## Local Setup

1. **Clone and install dependencies**
   ```bash
   git clone https://github.com/pavankumarbandikallu2001/documind-ai-workspace.git
   cd documind-ai-workspace
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```env
   DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"
   GEMINI_API_KEY="your-google-ai-studio-api-key"
   ```

3. **Push Prisma schema to PostgreSQL**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 in your browser.

---

## Deploying to Vercel

1. Push your latest commits to GitHub (`git push origin main`).
2. Open your Vercel project ([documind-ai](https://vercel.com/pavan-bdc6/documind-ai)) → **Settings → Environment Variables**.
3. Add `DATABASE_URL` and `GEMINI_API_KEY` for Production, Preview, and Development.
4. Trigger a redeploy (or push to `main`). Vercel runs `prisma generate && next build` automatically.

---

## Screenshots

> Add screenshots of your live Vercel deployment to `public/screenshots/` and link them below:
> - Desktop Workspace & AI Summary (`public/screenshots/desktop-ai.png`)
> - Mobile Responsive Layout (`public/screenshots/mobile-view.png`)
