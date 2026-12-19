import { GoogleGenAI } from "@google/genai";
import type { AiActionMode, AiRequestPayload } from "@/lib/types";

const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

function buildPrompt(payload: AiRequestPayload): {
  systemInstruction: string;
  userPrompt: string;
} {
  const safeTitle = payload.title.trim() || "Untitled Document";
  const safeContent = payload.content.trim();

  if (payload.mode === "summarize") {
    return {
      systemInstruction:
        "You are DocuMind AI, an expert document assistant. Provide a crisp, accurate summary of the user's document using clear bullet points and a brief 1-sentence takeaway. Only rely on information present in the document.",
      userPrompt: `Document Title: ${safeTitle}\n\nDocument Content:\n${safeContent}\n\nPlease summarize this document clearly.`,
    };
  }

  const question = payload.question?.trim() ?? "";
  return {
    systemInstruction:
      "You are DocuMind AI, an expert document assistant. Answer the user's question based strictly on the provided document. If the document does not contain enough information to answer, state that clearly.",
    userPrompt: `Document Title: ${safeTitle}\n\nDocument Content:\n${safeContent}\n\nUser Question: ${question}`,
  };
}

async function generateWithFallback(
  ai: GoogleGenAI,
  systemInstruction: string,
  userPrompt: string
): Promise<{ text: string; model: string }> {
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.3,
        },
      });
      const text = response.text?.trim() ?? "";
      if (text.length === 0) {
        throw new Error("Gemini returned an empty response.");
      }
      return { text, model };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to generate AI response.");
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          "GEMINI_API_KEY is not configured. Add your Google AI Studio key to .env.",
      },
      { status: 503 }
    );
  }

  try {
    const rawBody = (await request.json()) as Partial<AiRequestPayload>;
    const mode: AiActionMode | null =
      rawBody.mode === "summarize" || rawBody.mode === "ask"
        ? rawBody.mode
        : null;

    if (!mode) {
      return Response.json(
        { error: "Invalid AI mode. Expected 'summarize' or 'ask'." },
        { status: 400 }
      );
    }

    const title = typeof rawBody.title === "string" ? rawBody.title : "";
    const content = typeof rawBody.content === "string" ? rawBody.content : "";
    const question =
      typeof rawBody.question === "string" ? rawBody.question.trim() : "";

    if (content.trim().length === 0) {
      return Response.json(
        {
          error:
            "Please write or select a document with content before using DocuMind AI.",
        },
        { status: 400 }
      );
    }

    if (mode === "ask" && question.length === 0) {
      return Response.json(
        { error: "Please enter a question to ask about your document." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const { systemInstruction, userPrompt } = buildPrompt({
      mode,
      title,
      content,
      question,
    });

    const result = await generateWithFallback(
      ai,
      systemInstruction,
      userPrompt
    );

    return Response.json({
      answer: result.text,
      model: result.model,
      mode,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unexpected error while calling Gemini AI.";
    return Response.json({ error: message }, { status: 502 });
  }
}
