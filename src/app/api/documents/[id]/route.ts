import { Prisma } from "@/generated/prisma/client";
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

function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: unknown;
      content?: unknown;
    };

    const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
    const rawContent = typeof body.content === "string" ? body.content : "";

    if (rawTitle.length === 0 && rawContent.trim().length === 0) {
      return Response.json(
        { error: "Document title and content cannot both be empty." },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const updated = await prisma.document.update({
      where: { id },
      data: {
        title: rawTitle.length > 0 ? rawTitle : "Untitled Document",
        content: rawContent,
      },
    });

    return Response.json({ document: toDocumentDTO(updated) });
  } catch (error) {
    if (isNotFoundError(error)) {
      return Response.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to update document.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
    const { id } = await context.params;
    const prisma = getPrisma();

    await prisma.document.delete({
      where: { id },
    });

    return Response.json({ deletedId: id });
  } catch (error) {
    if (isNotFoundError(error)) {
      return Response.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to delete document.";
    return Response.json({ error: message }, { status: 500 });
  }
}
