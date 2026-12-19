export interface DocumentDTO {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export type AiActionMode = "summarize" | "ask";

export interface AiRequestPayload {
  mode: AiActionMode;
  title: string;
  content: string;
  question?: string;
}

export interface AiResponsePayload {
  answer: string;
  model: string;
  mode: AiActionMode;
}
