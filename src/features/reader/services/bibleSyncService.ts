import { z } from 'zod';
import { IBibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { INITIAL_SEED_VERSES } from '@/src/shared/constants/initialSeed';
import { api } from '@/src/shared/api/client';

const RemoteVerseItemSchema = z.object({
  book: z.number(),
  chapter: z.number(),
  verse: z.number(),
  text: z.string(),
});

const RemoteBibleDumpSchema = z.array(RemoteVerseItemSchema);

export interface SyncProgress {
  status: 'idle' | 'downloading' | 'saving' | 'completed' | 'error';
  percent: number;
  message: string;
}

const STARTER_SEED_TRANSLATION_ID = 'ACF11';
const DOWNLOAD_TIMEOUT_MS = 30_000;
const MIRROR_TIMEOUT_MS = 8_000;

async function readJsonWithProgress(
  response: Response,
  onDownloadRatio?: (ratio: number) => void
): Promise<unknown> {
  const contentLengthHeader = response.headers?.get?.('content-length');
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

  if (!totalBytes || !response.body || typeof response.body.getReader !== 'function') {
    return response.json();
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      onDownloadRatio?.(Math.min(1, received / totalBytes));
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder('utf-8').decode(merged);
  return JSON.parse(text);
}

export interface BibleSyncOptions {
  mirrorBaseUrl?: string | null;
}

export class BibleSyncService {
  private readonly mirrorBaseUrl: string | null;

  constructor(private repo: IBibleRepository, options?: BibleSyncOptions) {
    this.mirrorBaseUrl =
      options?.mirrorBaseUrl !== undefined ? options.mirrorBaseUrl : api.getBaseUrl();
  }

  private async fetchTranslationPayload(
    translationId: string,
    signal: AbortSignal,
    onDownloadRatio?: (ratio: number) => void
  ): Promise<unknown> {
    // 1. Try self-hosted Fastify mirror first if configured
    if (this.mirrorBaseUrl) {
      const mirrorController = new AbortController();
      const mirrorTimer = setTimeout(() => mirrorController.abort(), MIRROR_TIMEOUT_MS);
      const onParentAbort = () => mirrorController.abort();
      signal.addEventListener('abort', onParentAbort, { once: true });

      try {
        const mirrorUrl = `${this.mirrorBaseUrl.replace(/\/+$/, '')}/translations/${encodeURIComponent(translationId)}`;
        const mirrorRes = await fetch(mirrorUrl, { signal: mirrorController.signal });
        if (mirrorRes.ok) {
          return await readJsonWithProgress(mirrorRes, onDownloadRatio);
        }
      } catch {
        // Mirror unavailable or timed out — fall through cleanly to bolls.life
      } finally {
        clearTimeout(mirrorTimer);
        signal.removeEventListener('abort', onParentAbort);
      }
    }

    // 2. Fallback to public bolls.life static endpoint
    const url = `https://bolls.life/static/translations/${translationId}.json`;
    const response = await fetch(url, { signal });

    if (!response.ok) {
      throw new Error(`Falha no download da tradução (HTTP ${response.status})`);
    }

    return readJsonWithProgress(response, onDownloadRatio);
  }

  async downloadAndStoreTranslation(
    translationId = 'ACF11',
    onProgress?: (progress: SyncProgress) => void
  ): Promise<number> {
    const notify = (status: SyncProgress['status'], percent: number, message: string) => {
      onProgress?.({ status, percent, message });
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

    try {
      notify('downloading', 10, `Baixando versão ${translationId}...`);

      const rawData = await this.fetchTranslationPayload(
        translationId,
        controller.signal,
        (ratio) => {
          const pct = Math.round(10 + ratio * 40);
          notify('downloading', pct, `Baixando versão ${translationId} (${Math.round(ratio * 100)}%)...`);
        }
      );

      notify('saving', 55, 'Validando integridade dos textos bíblicos com Zod...');
      const parsedVerses = RemoteBibleDumpSchema.parse(rawData);

      if (parsedVerses.length === 0) {
        throw new Error(`A tradução ${translationId} retornou vazia.`);
      }

      const cleanedVerses = parsedVerses.map((v) => ({
        book: v.book,
        chapter: v.chapter,
        verse: v.verse,
        text: v.text.replace(/<[^>]*>/g, '').trim(),
      }));

      notify('saving', 75, `Gravando ${cleanedVerses.length.toLocaleString('pt-BR')} versículos no SQLite...`);
      const inserted = await this.repo.bulkInsertVerses(translationId, cleanedVerses, {
        markAsDownloaded: true,
      });

      notify('completed', 100, 'Tradução pronta para leitura offline!');
      return inserted;
    } catch (err) {
      if (translationId === STARTER_SEED_TRANSLATION_ID) {
        const currentCount = await this.repo.getVerseCount(translationId);
        if (currentCount === 0) {
          await this.repo.bulkInsertVerses(translationId, INITIAL_SEED_VERSES, {
            markAsDownloaded: false,
          });
        }
      }

      const errorMessage =
        err instanceof Error && err.name === 'AbortError'
          ? 'Tempo esgotado ao baixar tradução. Verifique sua conexão e tente novamente.'
          : err instanceof Error
            ? err.message
            : 'Erro ao sincronizar tradução bíblica';

      notify('error', 0, errorMessage);
      throw err instanceof Error && err.name === 'AbortError' ? new Error(errorMessage) : err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async ensureStarterContent(translationId = STARTER_SEED_TRANSLATION_ID): Promise<void> {
    if (translationId !== STARTER_SEED_TRANSLATION_ID) {
      return;
    }

    const isDownloaded = await this.repo.isTranslationDownloaded(translationId);
    if (!isDownloaded) {
      const count = await this.repo.getVerseCount(translationId);
      if (count === 0) {
        await this.repo.bulkInsertVerses(translationId, INITIAL_SEED_VERSES, {
          markAsDownloaded: false,
        });
      }
    }
  }
}
