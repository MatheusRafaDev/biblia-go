export interface RetrievedVerseContext {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface GeminiRagOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
}

export interface GeminiRagResult {
  answer: string;
}

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_GEMINI_TIMEOUT_MS = 12_000;

export async function generateGeminiRagAnswer(
  question: string,
  verses: RetrievedVerseContext[],
  options: GeminiRagOptions
): Promise<GeminiRagResult | null> {
  if (!options.apiKey || verses.length === 0) {
    return null;
  }

  const model = options.model ?? DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  const contextBlock = verses
    .map((v) => `- ${v.bookName} ${v.chapter}:${v.verse}: "${v.text}"`)
    .join('\n');

  const prompt = [
    'Você é um assistente de estudo bíblico reverente, claro e conciso em português (pt-BR).',
    'Responda à pergunta do usuário estritamente com base nos versículos fornecidos abaixo.',
    'Não invente versículos nem cite passagens fora do contexto abaixo.',
    'Se a pergunta não tiver relação com os versículos fornecidos, responda honestamente que não encontrou base nos versículos recuperados.',
    'Mantenha a resposta em no máximo 2 parágrafos curtos.',
    '',
    'Versículos recuperados:',
    contextBlock,
    '',
    `Pergunta do usuário: ${question}`,
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(options.apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 320,
        },
      }),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const generatedText = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!generatedText) {
      return null;
    }

    return { answer: generatedText };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
