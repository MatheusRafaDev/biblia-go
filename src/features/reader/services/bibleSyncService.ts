import { z } from 'zod';
import { IBibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { INITIAL_SEED_VERSES } from '@/src/shared/constants/initialSeed';
import {
  isBundledTranslation,
  loadBundledTranslation,
  LocalVerseRecord,
} from './bundledBibles';

const ObjectVerseSchema = z.object({
  book: z.number().int().min(1).max(66),
  chapter: z.number().int().positive(),
  verse: z.number().int().positive(),
  text: z.string(),
});

const TupleVerseSchema = z.tuple([
  z.number().int().min(1).max(66),
  z.number().int().positive(),
  z.number().int().positive(),
  z.string(),
]);

const LocalBibleDumpSchema = z.union([
  z.array(ObjectVerseSchema).min(1),
  z.array(TupleVerseSchema).min(1),
]);

export interface SyncProgress {
  status: 'idle' | 'downloading' | 'saving' | 'completed' | 'error';
  percent: number;
  message: string;
}

const DEFAULT_BUNDLED_TRANSLATION = 'ACF11';

function normalizeParsedDump(rawData: unknown): LocalVerseRecord[] {
  const parsed = LocalBibleDumpSchema.parse(rawData);
  return parsed
    .map((entry) => {
      if (Array.isArray(entry)) {
        return {
          book: entry[0],
          chapter: entry[1],
          verse: entry[2],
          text: entry[3].replace(/<[^>]*>/g, '').trim(),
        };
      }
      return {
        book: entry.book,
        chapter: entry.chapter,
        verse: entry.verse,
        text: entry.text.replace(/<[^>]*>/g, '').trim(),
      };
    })
    .filter((v) => v.text.length > 0);
}

/**
 * 100% Local Offline Bible Installer & Importer.
 * Installs complete bundled translations directly from the app package or from local JSON files,
 * with zero external API or network dependencies.
 */
export class BibleSyncService {
  constructor(private repo: IBibleRepository) {}

  async installBundledTranslation(
    translationId = DEFAULT_BUNDLED_TRANSLATION,
    onProgress?: (progress: SyncProgress) => void
  ): Promise<number> {
    const normalizedId = translationId.trim().toUpperCase();
    const notify = (status: SyncProgress['status'], percent: number, message: string) => {
      onProgress?.({ status, percent, message });
    };

    try {
      notify('downloading', 15, `Carregando tradução local ${normalizedId}...`);

      if (!isBundledTranslation(normalizedId)) {
        throw new Error(
          `A tradução ${normalizedId} não vem embutida no pacote. Use "Importar arquivo (.json)" para adicioná-la localmente.`
        );
      }

      const verses = loadBundledTranslation(normalizedId);
      if (!verses || verses.length === 0) {
        throw new Error(`Pacote local da tradução ${normalizedId} indisponível.`);
      }

      notify(
        'saving',
        55,
        `Indexando ${verses.length.toLocaleString('pt-BR')} versículos no banco local...`
      );

      const cleaned = verses.map((v) => ({
        book: v.book,
        chapter: v.chapter,
        verse: v.verse,
        text: v.text.replace(/<[^>]*>/g, '').trim(),
      }));

      const inserted = await this.repo.bulkInsertVerses(normalizedId, cleaned, {
        markAsDownloaded: true,
      });

      notify('completed', 100, `Tradução ${normalizedId} pronta para leitura 100% offline!`);
      return inserted;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Erro ao instalar tradução local.';
      notify('error', 0, errorMessage);
      throw err;
    }
  }

  /**
   * Backward-compatible alias for `installBundledTranslation` (100% local, zero network calls).
   */
  async downloadAndStoreTranslation(
    translationId = DEFAULT_BUNDLED_TRANSLATION,
    onProgress?: (progress: SyncProgress) => void
  ): Promise<number> {
    return this.installBundledTranslation(translationId, onProgress);
  }

  /**
   * Imports a Bible translation from a local JSON file chosen by the user.
   */
  async importTranslationFromJson(
    translationId: string,
    rawData: unknown,
    onProgress?: (progress: SyncProgress) => void
  ): Promise<number> {
    const normalizedId = translationId.trim().toUpperCase();
    const notify = (status: SyncProgress['status'], percent: number, message: string) => {
      onProgress?.({ status, percent, message });
    };

    try {
      notify('saving', 30, `Validando arquivo local da tradução ${normalizedId}...`);
      const cleaned = normalizeParsedDump(rawData);

      notify(
        'saving',
        70,
        `Gravando ${cleaned.length.toLocaleString('pt-BR')} versículos localmente...`
      );

      const inserted = await this.repo.bulkInsertVerses(normalizedId, cleaned, {
        markAsDownloaded: true,
      });

      notify('completed', 100, `Tradução ${normalizedId} importada com sucesso!`);
      return inserted;
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? `Arquivo de tradução inválido: ${err.message}`
          : 'Erro ao importar arquivo JSON de tradução.';
      notify('error', 0, errorMessage);
      throw err;
    }
  }

  /**
   * Ensures the default complete Bible (ACF11) is installed locally in SQLite on first boot.
   * Never makes any network calls.
   */
  async ensureStarterContent(
    translationId = DEFAULT_BUNDLED_TRANSLATION,
    onProgress?: (progress: SyncProgress) => void
  ): Promise<void> {
    const normalizedId = translationId.trim().toUpperCase();
    const isDownloaded = await this.repo.isTranslationDownloaded(normalizedId);
    if (isDownloaded) {
      return;
    }

    if (isBundledTranslation(normalizedId)) {
      try {
        await this.installBundledTranslation(normalizedId, onProgress);
        return;
      } catch {
        // Fall through to minimal starter seed if bundled asset is unavailable
      }
    }

    if (normalizedId === DEFAULT_BUNDLED_TRANSLATION) {
      const count = await this.repo.getVerseCount(normalizedId);
      if (count === 0) {
        await this.repo.bulkInsertVerses(normalizedId, INITIAL_SEED_VERSES, {
          markAsDownloaded: false,
        });
      }
    }
  }
}
