import WorkspaceClient from "@/components/WorkspaceClient";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import type { DocumentDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialDocuments: DocumentDTO[] = [];
  let initialWarning: string | null = null;

  if (!isDatabaseConfigured()) {
    initialWarning =
      "Database connection pending: add DATABASE_URL (Supabase or Neon PostgreSQL URI) to .env and run `npx prisma db push`.";
  } else {
    try {
      const prisma = getPrisma();
      const rows = await prisma.document.findMany({
        orderBy: { createdAt: "desc" },
      });
      initialDocuments = rows.map((doc) => ({
        id: doc.id,
        title: doc.title,
        content: doc.content,
        createdAt: doc.createdAt.toISOString(),
        updatedAt: doc.updatedAt.toISOString(),
      }));
    } catch {
      initialWarning =
        "Could not reach PostgreSQL. Verify DATABASE_URL in .env and run `npx prisma db push`.";
    }
  }

  return (
    <WorkspaceClient
      initialDocuments={initialDocuments}
      initialWarning={initialWarning}
    />
  );
}
