export interface SemanticThemeRow {
  id: string;
  theme: string;
  keywords: string;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface ScoredThemeMatch {
  row: SemanticThemeRow;
  score: number;
  matchedTerms: string[];
  isThemeMatch: boolean;
}

const PORTUGUESE_STOPWORDS = new Set([
  'a', 'ao', 'aos', 'as', 'o', 'os',
  'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas',
  'por', 'pelo', 'pela', 'pelos', 'pelas',
  'para', 'pra', 'pro', 'com', 'sem', 'sob', 'sobre', 'entre', 'ate', 'apos', 'antes', 'depois',
  'e', 'ou', 'mas', 'nem', 'que', 'se', 'pois', 'porque', 'porquanto',
  'como', 'qual', 'quais', 'quem', 'onde', 'quando', 'quanto', 'quantos', 'quanta', 'quantas',
  'eu', 'tu', 'ele', 'ela', 'nos', 'vos', 'eles', 'elas', 'voce', 'voces',
  'me', 'te', 'lhe', 'lhes', 'mim', 'ti', 'si', 'comigo', 'contigo', 'conosco',
  'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas',
  'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas', 'vosso', 'vossa',
  'este', 'esta', 'estes', 'estas', 'isto', 'esse', 'essa', 'esses', 'essas', 'isso',
  'aquele', 'aquela', 'aqueles', 'aquelas', 'aquilo',
  'ser', 'sou', 'es', 'eh', 'somos', 'sao', 'era', 'eram', 'foi', 'foram', 'fui', 'seja', 'sejam', 'sendo',
  'estar', 'estou', 'esta', 'estao', 'estava', 'esteve', 'estais',
  'ter', 'tenho', 'tem', 'temos', 'teve', 'tinha', 'terao',
  'haver', 'ha', 'houve', 'havia',
  'fazer', 'faco', 'faz', 'fazem', 'fez', 'feito', 'faca',
  'ir', 'vou', 'vai', 'vamos', 'vao',
  'poder', 'posso', 'pode', 'podemos', 'podem', 'podia',
  'dever', 'devo', 'deve', 'devemos', 'devem',
  'muito', 'muita', 'muitos', 'muitas', 'mais', 'menos', 'bem', 'mal', 'ja', 'ainda', 'tambem',
  'aqui', 'ali', 'la', 'hoje', 'ontem', 'amanha', 'sempre', 'nunca', 'tudo', 'todo', 'toda', 'todos', 'todas',
  'coisa', 'coisas', 'algo', 'alguem', 'ninguem', 'outro', 'outra', 'outros', 'outras', 'mesmo', 'mesma',
  'nao', 'sim', 'so', 'apenas', 'atraves', 'segundo', 'acerca', 'diante', 'contra',
  'biblia', 'biblico', 'biblica', 'biblicos', 'biblicas', 'escrituras', 'escritura', 'versiculo', 'versiculos',
  'ensina', 'ensinar', 'diz', 'dizer', 'fala', 'falar', 'significa', 'lidar', 'vencer', 'ter', 'dia',
]);

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function tokenizeText(input: string): string[] {
  return normalizeText(input)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

export function extractSignificantTerms(input: string): string[] {
  const tokens = tokenizeText(input);
  const unique = new Set<string>();

  for (const token of tokens) {
    if (token.length < 2) continue;
    if (PORTUGUESE_STOPWORDS.has(token)) continue;
    unique.add(token);
  }

  return Array.from(unique);
}

function tokenMatchesTarget(queryTerm: string, targetTokens: Set<string>): boolean {
  if (targetTokens.has(queryTerm)) {
    return true;
  }

  // Allow safe prefix matching only for longer root words (>= 5 chars) to handle plurals/conjugations
  if (queryTerm.length >= 5) {
    const stem = queryTerm.slice(0, -1);
    for (const target of targetTokens) {
      if (target.length >= 5 && (target.startsWith(queryTerm) || queryTerm.startsWith(target) || target.startsWith(stem))) {
        return true;
      }
    }
  }

  return false;
}

export function matchSemanticThemes(
  query: string,
  allThemes: SemanticThemeRow[],
  minScore = 0.45
): ScoredThemeMatch[] {
  const queryTerms = extractSignificantTerms(query);
  if (queryTerms.length === 0) {
    return [];
  }

  const results: ScoredThemeMatch[] = [];

  for (const row of allThemes) {
    const themeTokens = new Set(tokenizeText(row.theme));
    const keywordTokens = new Set(tokenizeText(row.keywords));
    const textTokens = new Set(tokenizeText(row.text));
    const bookTokens = new Set(tokenizeText(row.book_name));

    let themeHits = 0;
    let keywordHits = 0;
    let textHits = 0;
    const matchedTerms: string[] = [];

    for (const term of queryTerms) {
      const inTheme = tokenMatchesTarget(term, themeTokens);
      const inKeywords = tokenMatchesTarget(term, keywordTokens);
      const inText = tokenMatchesTarget(term, textTokens) || tokenMatchesTarget(term, bookTokens);

      if (inTheme) {
        themeHits++;
        matchedTerms.push(term);
      } else if (inKeywords) {
        keywordHits++;
        matchedTerms.push(term);
      } else if (inText) {
        textHits++;
        matchedTerms.push(term);
      }
    }

    if (matchedTerms.length === 0) {
      continue;
    }

    const isThemeMatch = themeHits > 0;
    const coverage = matchedTerms.length / queryTerms.length;

    // Require either a theme/keyword hit or strong text match (>= 50% of query terms and not just a single weak word)
    if (!isThemeMatch && keywordHits === 0) {
      if (textHits < 2 && coverage < 0.5) {
        continue;
      }
    }

    let score = 0;
    if (isThemeMatch) {
      score = 0.8 + coverage * 0.16 + Math.min(keywordHits, 2) * 0.015;
    } else if (keywordHits > 0) {
      score = 0.58 + coverage * 0.28 + Math.min(keywordHits - 1, 2) * 0.04;
    } else {
      score = 0.42 + coverage * 0.25;
    }

    score = Math.round(Math.min(Math.max(score, 0), 0.99) * 100) / 100;

    if (score >= minScore) {
      results.push({
        row,
        score,
        matchedTerms,
        isThemeMatch,
      });
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.matchedTerms.length - a.matchedTerms.length;
  });

  return results;
}
