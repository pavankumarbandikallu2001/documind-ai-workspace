# DocuMind AI Workspace

A full-stack, type-safe AI document workspace built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **PostgreSQL + Prisma ORM**, and the **Google Gemini API**.

- **Live App:** https://documind-ai-workspace-black.vercel.app/
- **GitHub Repository:** https://github.com/pavankumarbandikallu2001/documind-ai-workspace

---

## Screenshots

### Desktop Workspace & AI Summary
![Desktop Workspace](public/screenshots/desktop-ai.png)

### Mobile Responsive View (< 768px)
![Mobile Responsive View](public/screenshots/mobile-view.png)

---

## Features

- **Responsive 2-Column SaaS Workspace**: Fixed `260px` sidebar for saved documents on desktop (`>= 768px`) that stacks vertically on mobile screens (`< 768px`).
- **Cloud Persistence (PostgreSQL + Prisma 7)**: Create, edit, and delete documents stored in a cloud PostgreSQL database (Supabase) across devices.
- **Live Search Filter**: Real-time, case-insensitive search filtering across document titles and content.
- **DocuMind AI Assistant (`/api/ai`)**:
  - **Summarize Document**: 1-click concise summary with key takeaways powered by the Google Gemini Flash API.
  - **Ask AI**: Ask natural-language questions grounded in the active document's title and content.
- **Clean Empty & Validation States**: Friendly empty state (`"No documents found. Create your first note."`), inline validation, and zero console errors.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma 7 (`@prisma/adapter-pg`) |
| AI | Google Gemini API (`@google/genai`) |
| Deployment | Vercel |

---

## Architecture & API Routes

- `GET /api/documents` — Fetch all documents ordered by newest first (supports `?q=` search query).
- `POST /api/documents` — Create a new document in PostgreSQL.
- `PATCH /api/documents/[id]` — Update an existing document's title and content.
- `DELETE /api/documents/[id]` — Delete a document by ID.
- `POST /api/ai` — Summarize or answer questions about the current document using the Google Gemini API.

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
   DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"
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
2. Import the repository in [Vercel](https://vercel.com/) and configure **Environment Variables**:
   - `DATABASE_URL` (Supabase Session Pooler URI on port `5432`)
   - `GEMINI_API_KEY` (Google AI Studio key)
3. Deploy — Vercel automatically runs `prisma generate && next build`, serving the live workspace at https://documind-ai-workspace-black.vercel.app/.
