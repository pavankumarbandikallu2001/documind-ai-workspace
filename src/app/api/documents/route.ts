import type { NextRequest } from "next/server";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import type { DocumentDTO } from "@/lib/types";

function toDocumentDTO(doc: {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}): DocumentDTO {
  return {
    id: doc.id,
    title: doc.title,
    content: doc.content,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return Response.json(
      {
        error:
          "DATABASE_URL is not configured. Add your Neon or Supabase PostgreSQL connection string to .env.",
      },
      { status: 503 }
    );
  }

  try {
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const prisma = getPrisma();

    const documents = await prisma.document.findMany({
      where:
        query.length > 0
          ? {
              OR: [
                { title: { contains: query, mode: "insensitive" } },
                { content: { contains: query, mode: "insensitive" } },
              ],
            }
          : undefined,
      orderBy: { createdAt: "desc" },
    });

    return Response.json({
      documents: documents.map(toDocumentDTO),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load documents.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return Response.json(
      {
        error:
          "DATABASE_URL is not configured. Add your Neon or Supabase PostgreSQL connection string to .env.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      title?: unknown;
      content?: unknown;
    };

    const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
    const rawContent = typeof body.content === "string" ? body.content : "";

    if (rawTitle.length === 0 && rawContent.trim().length === 0) {
      return Response.json(
        { error: "Please provide a document title or content before saving." },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const created = await prisma.document.create({
      data: {
        title: rawTitle.length > 0 ? rawTitle : "Untitled Document",
        content: rawContent,
      },
    });

    return Response.json(
      { document: toDocumentDTO(created) },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create document.";
    return Response.json({ error: message }, { status: 500 });
  }
}
