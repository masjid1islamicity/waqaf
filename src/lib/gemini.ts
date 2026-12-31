import type { UserRole, SdgAiInsight } from '../types';

export interface AiTaskAnalysis {
  fiqhPriority: 'Daruriyyat' | 'Hajiyyat' | 'Tahsiniyyat';
  maqashidPillar:
    | 'Hifdz ad-Din (Agama)'
    | 'Hifdz an-Nafs (Jiwa)'
    | 'Hifdz al-Aql (Akal)'
    | 'Hifdz an-Nasl (Keturunan)'
    | 'Hifdz al-Mal (Harta)';
  urgencyExplanation: string;
  recommendedSteps: string[];
  shariaReference: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface StreamAssistantParams {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  userRole: UserRole;
  contextSnapshot: string;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

async function parseErrorResponse(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignore JSON parse errors
  }
  return `Permintaan gagal dengan status ${response.status}.`;
}

export async function streamAssistantChat({
  messages,
  userRole,
  contextSnapshot,
  signal,
  onDelta
}: StreamAssistantParams): Promise<void> {
  const response = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      userRole,
      contextSnapshot
    }),
    signal
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response);
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Aliran respons server tidak tersedia.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';

      for (const rawEvent of parts) {
        const lines = rawEvent.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          let payload: { type?: string; text?: string; error?: string };
          try {
            payload = JSON.parse(jsonStr);
          } catch {
            continue;
          }
          if (payload.type === 'delta' && typeof payload.text === 'string') {
            onDelta(payload.text);
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Terjadi kesalahan saat memproses jawaban AI.');
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function analyzeTaskWithGemini(
  title: string,
  description: string
): Promise<AiTaskAnalysis> {
  const response = await fetch('/api/assistant/analyze-task', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description })
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response);
    throw new Error(message);
  }

  return (await response.json()) as AiTaskAnalysis;
}

export async function generateExecutiveReportAi(dataSummary: string): Promise<string> {
  const response = await fetch('/api/assistant/executive-report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataSummary })
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response);
    throw new Error(message);
  }

  const data = (await response.json()) as { summary?: string };
  if (!data?.summary) {
    throw new Error('Ringkasan eksekutif dari server kosong.');
  }
  return data.summary;
}

export async function analyzeSdgImpactWithAi(sdgSummary: string): Promise<SdgAiInsight> {
  const response = await fetch('/api/assistant/sdg-impact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sdgSummary })
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response);
    throw new Error(message);
  }

  return (await response.json()) as SdgAiInsight;
}
