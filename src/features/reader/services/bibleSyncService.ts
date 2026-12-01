import { z } from 'zod';
import { IBibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { INITIAL_SEED_VERSES } from '@/src/shared/constants/initialSeed';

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

export class BibleSyncService {
  constructor(private repo: IBibleRepository) {}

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

      const url = `https://bolls.life/static/translations/${translationId}.json`;
      const response = await fetch(url, { signal: controller.signal });

      if (!response.ok) {
        throw new Error(`Falha no download da tradução (HTTP ${response.status})`);
      }

      notify('downloading', 40, 'Processando dados da tradução...');
      const rawData = await response.json();

      // Validate with Zod
      notify('saving', 60, 'Validando integridade dos textos bíblicos com Zod...');
      const parsedVerses = RemoteBibleDumpSchema.parse(rawData);

      if (parsedVerses.length === 0) {
        throw new Error(`A tradução ${translationId} retornou vazia.`);
      }

      // Clean HTML tags from verse text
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
      // Only seed Portuguese starter verses into ACF11 when completely empty,
      // and NEVER mark the translation as fully downloaded on failure.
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
