export interface LocalThemeEntry {
  id: string;
  theme: string;
  keywords: string;
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface LocalThemeMatch {
  entry: LocalThemeEntry;
  score: number;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

const PORTUGUESE_STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'sob', 'sobre',
  'que', 'quem', 'qual', 'quais', 'como', 'quando', 'onde', 'porque', 'pois',
  'mas', 'porem', 'contudo', 'todavia', 'entao', 'assim', 'tambem', 'muito', 'mais',
  'menos', 'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'seu', 'sua', 'nosso',
  'nossa', 'este', 'esta', 'isso', 'isto', 'aquele', 'aquela', 'ele', 'ela', 'eles',
  'elas', 'nos', 'vos', 'voce', 'voces', 'ser', 'estar', 'ter', 'haver', 'fazer',
  'foi', 'era', 'sao', 'esta', 'estao', 'tem', 'tenho', 'pode', 'posso', 'quero',
  'fala', 'diz', 'ensina', 'biblia', 'escrituras', 'versiculo', 'versiculos',
  'segundo', 'entre', 'pelo', 'pela', 'pelos', 'pelas', 'aos', 'das', 'dos',
]);

export const LOCAL_CURATED_THEMES: LocalThemeEntry[] = [
  {
    id: 'loc_1',
    theme: 'ansiedade',
    keywords: 'ansiedade preocupacao inquietacao medo aflicao futuro cuidado paz descanso oracao peticao',
    bookId: 50,
    bookName: 'Filipenses',
    chapter: 4,
    verse: 6,
    text: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças.',
  },
  {
    id: 'loc_2',
    theme: 'ansiedade',
    keywords: 'cansaco fardo descanso alivio paz fardos pesados oprimido jugo suave',
    bookId: 40,
    bookName: 'Mateus',
    chapter: 11,
    verse: 28,
    text: 'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.',
  },
  {
    id: 'loc_3',
    theme: 'esperança',
    keywords: 'esperanca futuro desanimo renovo asas aguias forca esperar socorro',
    bookId: 23,
    bookName: 'Isaías',
    chapter: 40,
    verse: 31,
    text: 'Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.',
  },
  {
    id: 'loc_4',
    theme: 'fé',
    keywords: 'fe certeza conviccao crer fidelidade invisivel fundamento promessa',
    bookId: 58,
    bookName: 'Hebreus',
    chapter: 11,
    verse: 1,
    text: 'Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem.',
  },
  {
    id: 'loc_5',
    theme: 'perdão',
    keywords: 'perdao magoa ofensa reconciliacao misericordia perdoar graca benignidade',
    bookId: 49,
    bookName: 'Efésios',
    chapter: 4,
    verse: 32,
    text: 'Antes sede uns para com os outros benignos, misericordiosos, perdoando-vos uns aos outros, como também Deus vos perdoou em Cristo.',
  },
  {
    id: 'loc_6',
    theme: 'amor',
    keywords: 'amor agape compaixao paciencia bondade sacrificio caridade benigno',
    bookId: 46,
    bookName: '1 Coríntios',
    chapter: 13,
    verse: 4,
    text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.',
  },
  {
    id: 'loc_7',
    theme: 'provisão',
    keywords: 'provisao providencia pastor falta sustento cuidado vale sombra mesa uncao',
    bookId: 19,
    bookName: 'Salmos',
    chapter: 23,
    verse: 1,
    text: 'O Senhor é o meu pastor, nada me faltará.',
  },
  {
    id: 'loc_8',
    theme: 'propósito',
    keywords: 'proposito vontade planos plano futuro esperanca soberania designio',
    bookId: 24,
    bookName: 'Jeremias',
    chapter: 29,
    verse: 11,
    text: 'Porque eu bem sei os pensamentos que tenho a vosso respeito, diz o Senhor; pensamentos de paz, e não de mal, para vos dar o fim que esperais.',
  },
  {
    id: 'loc_9',
    theme: 'paz',
    keywords: 'paz serenidade tranquilidade coracao medo consolo calma sossego',
    bookId: 43,
    bookName: 'João',
    chapter: 14,
    verse: 27,
    text: 'Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá. Não se turbe o vosso coração, nem se atemorize.',
  },
  {
    id: 'loc_10',
    theme: 'sabedoria',
    keywords: 'sabedoria entendimento discernimento conselho caminho direcao veredas confiar',
    bookId: 20,
    bookName: 'Provérbios',
    chapter: 3,
    verse: 5,
    text: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.',
  },
  {
    id: 'loc_11',
    theme: 'gratidão',
    keywords: 'gratidao agradecer gracas louvor alegria bencaos reconhecimento',
    bookId: 52,
    bookName: '1 Tessalonicenses',
    chapter: 5,
    verse: 18,
    text: 'Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus para convosco.',
  },
  {
    id: 'loc_12',
    theme: 'consolo',
    keywords: 'consolo tristeza choro lagrimas luto alivio refugio abrigo fortaleza socorro angustia',
    bookId: 19,
    bookName: 'Salmos',
    chapter: 46,
    verse: 1,
    text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.',
  },
  {
    id: 'loc_13',
    theme: 'força',
    keywords: 'forca coragem animo firmeza vencer fortaleza cristo fraqueza',
    bookId: 50,
    bookName: 'Filipenses',
    chapter: 4,
    verse: 13,
    text: 'Posso todas as coisas em Cristo que me fortalece.',
  },
  {
    id: 'loc_14',
    theme: 'proteção',
    keywords: 'protecao abrigo livramento anjos sombra altissimo seguranca perigo medo',
    bookId: 19,
    bookName: 'Salmos',
    chapter: 91,
    verse: 1,
    text: 'Aquele que habita no esconderijo do Altíssimo, à sombra do Onipotente descansará.',
  },
  {
    id: 'loc_15',
    theme: 'oração',
    keywords: 'oracao orar clamar pedir buscar bater suplica resposta joelhos',
    bookId: 40,
    bookName: 'Mateus',
    chapter: 7,
    verse: 7,
    text: 'Pedi, e dar-se-vos-á; buscai, e encontrareis; batei, e abrir-se-vos-á.',
  },
  {
    id: 'loc_16',
    theme: 'salvação',
    keywords: 'salvacao graca redencao vida eterna cristo filho amor crer evangelho',
    bookId: 43,
    bookName: 'João',
    chapter: 3,
    verse: 16,
    text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.',
  },
  {
    id: 'loc_17',
    theme: 'família',
    keywords: 'familia casa lar filhos pais casamento servir senhor educacao',
    bookId: 6,
    bookName: 'Josué',
    chapter: 24,
    verse: 15,
    text: 'Porém, se vos parece mal aos vossos olhos servir ao Senhor, escolhei hoje a quem sirvais; porém eu e a minha casa serviremos ao Senhor.',
  },
  {
    id: 'loc_18',
    theme: 'alegria',
    keywords: 'alegria gozo regozijo felicidade contentamento louvor forca',
    bookId: 16,
    bookName: 'Neemias',
    chapter: 8,
    verse: 10,
    text: 'Não vos entristeçais; porque a alegria do Senhor é a vossa força.',
  },
  {
    id: 'loc_19',
    theme: 'humildade',
    keywords: 'humildade mansidao orgulho soberba servir coracao humilde',
    bookId: 59,
    bookName: 'Tiago',
    chapter: 4,
    verse: 6,
    text: 'Deus resiste aos soberbos, mas dá graça aos humildes.',
  },
  {
    id: 'loc_20',
    theme: 'amizade',
    keywords: 'amizade amigo irmao companheiro lealdade comunhao apoio',
    bookId: 20,
    bookName: 'Provérbios',
    chapter: 17,
    verse: 17,
    text: 'Em todo o tempo ama o amigo e para a hora da angústia nasce o irmão.',
  },
];

export function normalizePortugueseText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSignificantTerms(input: string): string[] {
  const normalized = normalizePortugueseText(input);
  if (!normalized) return [];
  const rawTokens = normalized.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter(
    (token) =>
      !PORTUGUESE_STOPWORDS.has(token) &&
      (token.length >= 3 || token === 'fe')
  );
  return Array.from(new Set(meaningful));
}

export function matchLocalThemes(
  query: string,
  entries: LocalThemeEntry[] = LOCAL_CURATED_THEMES,
  minScore = 0.5
): LocalThemeMatch[] {
  const queryTerms = extractSignificantTerms(query);
  if (queryTerms.length === 0) return [];

  const matches: LocalThemeMatch[] = [];

  for (const entry of entries) {
    const themeTokens = new Set(normalizePortugueseText(entry.theme).split(' ').filter(Boolean));
    const keywordTokens = new Set(
      normalizePortugueseText(entry.keywords).split(' ').filter(Boolean)
    );
    const textTokens = new Set(normalizePortugueseText(entry.text).split(' ').filter(Boolean));

    let bestScore = 0;
    let matchedCount = 0;

    for (const term of queryTerms) {
      if (themeTokens.has(term)) {
        bestScore = Math.max(bestScore, 0.96);
        matchedCount += 1;
      } else if (keywordTokens.has(term)) {
        bestScore = Math.max(bestScore, 0.85);
        matchedCount += 1;
      } else if (term.length >= 4 && textTokens.has(term)) {
        bestScore = Math.max(bestScore, 0.62);
        matchedCount += 1;
      }
    }

    if (matchedCount > 0) {
      const bonus = Math.min(0.03 * (matchedCount - 1), 0.04);
      const finalScore = Math.min(0.99, Number((bestScore + bonus).toFixed(2)));
      if (finalScore >= minScore) {
        matches.push({ entry, score: finalScore });
      }
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * Splits a verse string into highlighted vs plain segments matching the user's query terms
 * (accent-insensitive, case-insensitive).
 */
export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  const terms = extractSignificantTerms(query);
  if (terms.length === 0 || !text) {
    return [{ text, highlighted: false }];
  }

  // Map each character index in normalized text back to original indices
  const normChars: string[] = [];
  const origIdxMap: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const decomposed = ch
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    for (let j = 0; j < decomposed.length; j++) {
      normChars.push(decomposed[j]);
      origIdxMap.push(i);
    }
  }

  const normalizedFull = normChars.join('');
  const highlightMask = new Array<boolean>(text.length).fill(false);

  for (const term of terms) {
    let start = 0;
    while (start < normalizedFull.length) {
      const idx = normalizedFull.indexOf(term, start);
      if (idx === -1) break;
      for (let k = idx; k < idx + term.length && k < origIdxMap.length; k++) {
        highlightMask[origIdxMap[k]] = true;
      }
      start = idx + term.length;
    }
  }

  const segments: HighlightSegment[] = [];
  let segStart = 0;
  let currentFlag = highlightMask[0];

  for (let i = 1; i < text.length; i++) {
    if (highlightMask[i] !== currentFlag) {
      segments.push({ text: text.slice(segStart, i), highlighted: currentFlag });
      segStart = i;
      currentFlag = highlightMask[i];
    }
  }
  segments.push({ text: text.slice(segStart), highlighted: currentFlag });
  return segments;
}
