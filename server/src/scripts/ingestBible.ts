import { getDatabase } from '../db/client.js';
import { storeTranslationMirror, MirrorVerseItem } from '../modules/translations/translations.routes.js';

/**
 * Ingests a full Bible translation (default: ACF11) into the server SQLite mirror
 * and populates the server-side FTS5 index (`bible_verses` + `bible_verses_fts`).
 */
export async function runFullBibleIngestion(translationId = 'ACF11'): Promise<{ verseCount: number; etag: string }> {
  const db = getDatabase();
  const normalized = translationId.trim().toUpperCase();
  const response = await fetch(`https://bolls.life/static/translations/${normalized}.json`);
  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} ao baixar tradução ${normalized}`);
  }
  const verses = (await response.json()) as MirrorVerseItem[];
  const result = storeTranslationMirror(db, normalized, verses, true);
  return result;
}

if (process.argv[1]?.endsWith('ingestBible.js') || process.argv[1]?.endsWith('ingestBible.ts')) {
  const target = process.argv[2] ?? 'ACF11';
  runFullBibleIngestion(target)
    .then(({ verseCount }) => {
      console.log(`✅ Tradução ${target} ingerida com sucesso no espelho e FTS5 (${verseCount} versículos).`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Falha na ingestão:', err);
      process.exit(1);
    });
}
