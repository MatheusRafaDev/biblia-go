export interface CrossReference {
  targetBookId: number;
  targetBookName: string;
  targetChapter: number;
  targetVerse: number;
  theme?: string;
  previewText?: string;
}

export interface VerseCrossReference {
  bookId: number;
  chapter: number;
  verse: number;
  references: CrossReference[];
}

export const CROSS_REFERENCES_DATA: VerseCrossReference[] = [
  // Gênesis 1:1
  {
    bookId: 1,
    chapter: 1,
    verse: 1,
    references: [
      {
        targetBookId: 43,
        targetBookName: 'João',
        targetChapter: 1,
        targetVerse: 1,
        theme: 'Criação e o Verbo Eterno',
        previewText: 'No princípio era o Verbo, e o Verbo estava com Deus...',
      },
      {
        targetBookId: 51,
        targetBookName: 'Colossenses',
        targetChapter: 1,
        targetVerse: 16,
        theme: 'Cristo Criador de Todas as Coisas',
        previewText: 'Porque nele foram criadas todas as coisas que há nos céus e na terra...',
      },
      {
        targetBookId: 58,
        targetBookName: 'Hebreus',
        targetChapter: 1,
        targetVerse: 2,
        theme: 'O Herdeiro de Todas as Coisas',
        previewText: 'A quem constituiu herdeiro de tudo, por quem fez também o mundo.',
      },
    ],
  },
  // Gênesis 3:15
  {
    bookId: 1,
    chapter: 3,
    verse: 15,
    references: [
      {
        targetBookId: 48,
        targetBookName: 'Gálatas',
        targetChapter: 4,
        targetVerse: 4,
        theme: 'Nascido de Mulher',
        previewText: 'Vindo a plenitude dos tempos, Deus enviou seu Filho, nascido de mulher...',
      },
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 16,
        targetVerse: 20,
        theme: 'Vitória sobre o Inimigo',
        previewText: 'E o Deus de paz esmagará em breve a Satanás debaixo dos vossos pés.',
      },
      {
        targetBookId: 62,
        targetBookName: '1 João',
        targetChapter: 3,
        targetVerse: 8,
        theme: 'Destruição das Obras das Trevas',
        previewText: 'Para isto o Filho de Deus se manifestou: para desfazer as obras do diabo.',
      },
    ],
  },
  // Salmos 23:1
  {
    bookId: 19,
    chapter: 23,
    verse: 1,
    references: [
      {
        targetBookId: 43,
        targetBookName: 'João',
        targetChapter: 10,
        targetVerse: 11,
        theme: 'O Bom Pastor',
        previewText: 'Eu sou o bom pastor; o bom pastor dá a sua vida pelas ovelhas.',
      },
      {
        targetBookId: 50,
        targetBookName: 'Filipenses',
        targetChapter: 4,
        targetVerse: 19,
        theme: 'Provisão de Todas as Necessidades',
        previewText: 'O meu Deus, segundo as suas riquezas, suprirá todas as vossas necessidades...',
      },
      {
        targetBookId: 60,
        targetBookName: '1 Pedro',
        targetChapter: 2,
        targetVerse: 25,
        theme: 'O Pastor de Nossas Almas',
        previewText: 'Mas agora tendes voltado ao Pastor e Bispo das vossas almas.',
      },
    ],
  },
  // Salmos 91:1
  {
    bookId: 19,
    chapter: 91,
    verse: 1,
    references: [
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 27,
        targetVerse: 5,
        theme: 'O Esconderijo do Pavilhão',
        previewText: 'Pois no dia da adversidade me esconderá no seu pavilhão...',
      },
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 31,
        targetVerse: 20,
        theme: 'Refúgio na Presença de Deus',
        previewText: 'Tu os esconderás, no secreto da tua presença...',
      },
    ],
  },
  // Salmos 119:105
  {
    bookId: 19,
    chapter: 119,
    verse: 105,
    references: [
      {
        targetBookId: 20,
        targetBookName: 'Provérbios',
        targetChapter: 6,
        targetVerse: 23,
        theme: 'Lâmpada e Luz',
        previewText: 'Porque o mandamento é lâmpada, e a lei é luz...',
      },
      {
        targetBookId: 61,
        targetBookName: '2 Pedro',
        targetChapter: 1,
        targetVerse: 19,
        theme: 'Palavra Profética',
        previewText: 'Como a uma luz que alumia em lugar escuro...',
      },
    ],
  },
  // Provérbios 3:5
  {
    bookId: 20,
    chapter: 3,
    verse: 5,
    references: [
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 37,
        targetVerse: 5,
        theme: 'Entrega do Caminho',
        previewText: 'Entrega o teu caminho ao Senhor; confia nele, e ele o fará.',
      },
      {
        targetBookId: 24,
        targetBookName: 'Jeremias',
        targetChapter: 17,
        targetVerse: 7,
        theme: 'Bendito o que Confia',
        previewText: 'Bendito o homem que confia no Senhor, e cuja esperança é o Senhor.',
      },
    ],
  },
  // Isaías 40:31
  {
    bookId: 23,
    chapter: 40,
    verse: 31,
    references: [
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 103,
        targetVerse: 5,
        theme: 'Renovação como a Águia',
        previewText: 'De sorte que a tua mocidade se renova como a da águia.',
      },
      {
        targetBookId: 47,
        targetBookName: '2 Coríntios',
        targetChapter: 4,
        targetVerse: 16,
        theme: 'Renovação Interior Diária',
        previewText: 'Ainda que o nosso homem exterior se corrompa, o interior se renova de dia em dia.',
      },
    ],
  },
  // Isaías 53:5
  {
    bookId: 23,
    chapter: 53,
    verse: 5,
    references: [
      {
        targetBookId: 60,
        targetBookName: '1 Pedro',
        targetChapter: 2,
        targetVerse: 24,
        theme: 'Pelas suas Feridas Sarados',
        previewText: 'Levando ele mesmo em seu corpo os nossos pecados sobre o madeiro...',
      },
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 4,
        targetVerse: 25,
        theme: 'Entregue por Nossos Pecados',
        previewText: 'O qual por nossos pecados foi entregue, e ressuscitou para nossa justificação.',
      },
      {
        targetBookId: 46,
        targetBookName: '1 Coríntios',
        targetChapter: 15,
        targetVerse: 3,
        theme: 'Morte Segundo as Escrituras',
        previewText: 'Cristo morreu por nossos pecados, segundo as Escrituras.',
      },
    ],
  },
  // Jeremias 29:11
  {
    bookId: 24,
    chapter: 29,
    verse: 11,
    references: [
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 8,
        targetVerse: 28,
        theme: 'Todas as Coisas Cooperam',
        previewText: 'Sabemos que todas as coisas cooperam para o bem daqueles que amam a Deus...',
      },
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 1,
        targetVerse: 11,
        theme: 'O Propósito Divino',
        previewText: 'Predestinados segundo o propósito daquele que faz todas as coisas...',
      },
    ],
  },
  // Mateus 6:33
  {
    bookId: 40,
    chapter: 6,
    verse: 33,
    references: [
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 37,
        targetVerse: 25,
        theme: 'O Justo Jamais Desamparado',
        previewText: 'Fui moço, e agora sou velho; mas nunca vi desamparado o justo...',
      },
      {
        targetBookId: 42,
        targetBookName: 'Lucas',
        targetChapter: 12,
        targetVerse: 31,
        theme: 'Buscar o Reino',
        previewText: 'Buscai antes o reino de Deus, e todas estas coisas vos serão acrescentadas.',
      },
      {
        targetBookId: 54,
        targetBookName: '1 Timóteo',
        targetChapter: 4,
        targetVerse: 8,
        theme: 'Promessa da Vida Presente e Futura',
        previewText: 'A piedade para tudo é proveitosa, tendo a promessa da vida presente e da que há de vir.',
      },
    ],
  },
  // Mateus 11:28
  {
    bookId: 40,
    chapter: 11,
    verse: 28,
    references: [
      {
        targetBookId: 24,
        targetBookName: 'Jeremias',
        targetChapter: 31,
        targetVerse: 25,
        theme: 'Saciando a Alma Cansada',
        previewText: 'Porque satisfiz a alma cansada, e toda a alma entristecida recriei.',
      },
      {
        targetBookId: 43,
        targetBookName: 'João',
        targetChapter: 7,
        targetVerse: 37,
        theme: 'Quem Tem Sede Venha',
        previewText: 'Se alguém tem sede, venha a mim, e beba.',
      },
    ],
  },
  // João 1:1
  {
    bookId: 43,
    chapter: 1,
    verse: 1,
    references: [
      {
        targetBookId: 1,
        targetBookName: 'Gênesis',
        targetChapter: 1,
        targetVerse: 1,
        theme: 'O Princípio da Criação',
        previewText: 'No princípio criou Deus o céu e a terra.',
      },
      {
        targetBookId: 62,
        targetBookName: '1 João',
        targetChapter: 1,
        targetVerse: 1,
        theme: 'A Palavra da Vida',
        previewText: 'O que era desde o princípio, o que ouvimos, o que vimos com os nossos olhos...',
      },
      {
        targetBookId: 66,
        targetBookName: 'Apocalipse',
        targetChapter: 19,
        targetVerse: 13,
        theme: 'O Nome do Verbo',
        previewText: 'Estava vestido de uma veste tingida em sangue; e o seu nome se chama a Palavra de Deus.',
      },
    ],
  },
  // João 3:16
  {
    bookId: 43,
    chapter: 3,
    verse: 16,
    references: [
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 5,
        targetVerse: 8,
        theme: 'Prova do Amor Divino',
        previewText: 'Mas Deus prova o seu amor para conosco, em que Cristo morreu por nós...',
      },
      {
        targetBookId: 62,
        targetBookName: '1 João',
        targetChapter: 4,
        targetVerse: 9,
        theme: 'Amor Manifestado',
        previewText: 'Nisto se manifestou o amor de Deus para conosco: que enviou seu Filho unigênito...',
      },
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 2,
        targetVerse: 4,
        theme: 'Grande Amor e Misericórdia',
        previewText: 'Mas Deus, que é riquíssimo em misericórdia, pelo seu muito amor com que nos amou...',
      },
    ],
  },
  // João 14:6
  {
    bookId: 43,
    chapter: 14,
    verse: 6,
    references: [
      {
        targetBookId: 44,
        targetBookName: 'Atos',
        targetChapter: 4,
        targetVerse: 12,
        theme: 'Salvação Exclusiva em Cristo',
        previewText: 'E em nenhum outro há salvação, porque também debaixo do céu nenhum outro nome há...',
      },
      {
        targetBookId: 54,
        targetBookName: '1 Timóteo',
        targetChapter: 2,
        targetVerse: 5,
        theme: 'Único Mediador',
        previewText: 'Porque há um só Deus, e um só Mediador entre Deus e os homens, Jesus Cristo homem.',
      },
      {
        targetBookId: 58,
        targetBookName: 'Hebreus',
        targetChapter: 10,
        targetVerse: 20,
        theme: 'O Novo e Vivo Caminho',
        previewText: 'Pelo novo e vivo caminho que ele nos consagrou, pelo véu, isto é, pela sua carne.',
      },
    ],
  },
  // Romanos 8:28
  {
    bookId: 45,
    chapter: 8,
    verse: 28,
    references: [
      {
        targetBookId: 1,
        targetBookName: 'Gênesis',
        targetChapter: 50,
        targetVerse: 20,
        theme: 'Deus Muda o Mal em Bem',
        previewText: 'Vós bem intentastes mal contra mim; porém Deus o intentou para bem...',
      },
      {
        targetBookId: 24,
        targetBookName: 'Jeremias',
        targetChapter: 29,
        targetVerse: 11,
        theme: 'Pensamentos de Paz',
        previewText: 'Porque eu bem sei os pensamentos que penso de vós, diz o Senhor...',
      },
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 1,
        targetVerse: 11,
        theme: 'Soberania e Propósito',
        previewText: 'Nele, digo, em quem também fomos feitos herança...',
      },
    ],
  },
  // Romanos 12:2
  {
    bookId: 45,
    chapter: 12,
    verse: 2,
    references: [
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 4,
        targetVerse: 23,
        theme: 'Renovação do Espírito da Mente',
        previewText: 'E vos renoveis no espírito da vossa mente.',
      },
      {
        targetBookId: 62,
        targetBookName: '1 João',
        targetChapter: 2,
        targetVerse: 15,
        theme: 'Não Amar o Mundo',
        previewText: 'Não ameis o mundo, nem o que no mundo há. Se alguém ama o mundo, o amor do Pai não está nele.',
      },
    ],
  },
  // 1 Coríntios 13:4
  {
    bookId: 46,
    chapter: 13,
    verse: 4,
    references: [
      {
        targetBookId: 51,
        targetBookName: 'Colossenses',
        targetChapter: 3,
        targetVerse: 12,
        theme: 'Revestimento de Amor',
        previewText: 'Revesti-vos, pois, como eleitos de Deus, de entranhas de misericórdia, benignidade...',
      },
      {
        targetBookId: 60,
        targetBookName: '1 Pedro',
        targetChapter: 4,
        targetVerse: 8,
        theme: 'Amor Cobre Multidão de Pecados',
        previewText: 'Tende ardente amor uns para com os outros; porque o amor cobrirá a multidão de pecados.',
      },
    ],
  },
  // 2 Coríntios 5:17
  {
    bookId: 47,
    chapter: 5,
    verse: 17,
    references: [
      {
        targetBookId: 48,
        targetBookName: 'Gálatas',
        targetChapter: 6,
        targetVerse: 15,
        theme: 'Nova Criatura',
        previewText: 'Porque em Cristo Jesus nem a circuncisão nem a incircuncisão vale coisa alguma, mas o ser nova criatura.',
      },
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 2,
        targetVerse: 10,
        theme: 'Feitura Dele em Cristo',
        previewText: 'Porque somos feitura sua, criados em Cristo Jesus para as boas obras...',
      },
    ],
  },
  // Gálatas 5:22
  {
    bookId: 48,
    chapter: 5,
    verse: 22,
    references: [
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 5,
        targetVerse: 9,
        theme: 'O Fruto da Luz',
        previewText: 'Porque o fruto do Espírito está em toda a bondade, e justiça e verdade.',
      },
      {
        targetBookId: 51,
        targetBookName: 'Colossenses',
        targetChapter: 3,
        targetVerse: 12,
        theme: 'Vestimentas da Graça',
        previewText: 'De entranhas de misericórdia, de benignidade, humildade, mansidão, longanimidade...',
      },
    ],
  },
  // Efésios 2:8
  {
    bookId: 49,
    chapter: 2,
    verse: 8,
    references: [
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 3,
        targetVerse: 24,
        theme: 'Justificados Gratuitamente',
        previewText: 'Sendo justificados gratuitamente pela sua graça, pela redenção que há em Cristo Jesus.',
      },
      {
        targetBookId: 56,
        targetBookName: 'Tito',
        targetChapter: 3,
        targetVerse: 5,
        theme: 'Não por Obras de Justiça',
        previewText: 'Não pelas obras de justiça que houvéssemos feito, mas segundo a sua misericórdia, nos salvou...',
      },
    ],
  },
  // Filipenses 4:6
  {
    bookId: 50,
    chapter: 4,
    verse: 6,
    references: [
      {
        targetBookId: 60,
        targetBookName: '1 Pedro',
        targetChapter: 5,
        targetVerse: 7,
        theme: 'Lançando Toda a Ansiedade',
        previewText: 'Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós.',
      },
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 55,
        targetVerse: 22,
        theme: 'Confia a Carga ao Senhor',
        previewText: 'Lança o teu cuidado sobre o Senhor, e ele te susterá...',
      },
      {
        targetBookId: 40,
        targetBookName: 'Mateus',
        targetChapter: 6,
        targetVerse: 25,
        theme: 'Não Andeis Cuidadosos',
        previewText: 'Não andeis cuidadosos quanto à vossa vida, pelo que haveis de comer ou beber...',
      },
    ],
  },
  // Filipenses 4:13
  {
    bookId: 50,
    chapter: 4,
    verse: 13,
    references: [
      {
        targetBookId: 47,
        targetBookName: '2 Coríntios',
        targetChapter: 12,
        targetVerse: 9,
        theme: 'A Graça que me Basta',
        previewText: 'A minha graça te basta, porque o meu poder se aperfeiçoa na fraqueza.',
      },
      {
        targetBookId: 49,
        targetBookName: 'Efésios',
        targetChapter: 3,
        targetVerse: 16,
        theme: 'Fortalecidos no Homem Interior',
        previewText: 'Que vos conceda que sejais corroborados com poder pelo seu Espírito no homem interior.',
      },
    ],
  },
  // 2 Timóteo 3:16
  {
    bookId: 55,
    chapter: 3,
    verse: 16,
    references: [
      {
        targetBookId: 61,
        targetBookName: '2 Pedro',
        targetChapter: 1,
        targetVerse: 21,
        theme: 'Inspirados pelo Espírito Santo',
        previewText: 'Porque a profecia nunca jamais foi produzida por vontade de homem algum; mas homens santos falaram...',
      },
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 15,
        targetVerse: 4,
        theme: 'Escritas para Nosso Ensino',
        previewText: 'Porque tudo o que dantes foi escrito, para nosso ensino foi escrito...',
      },
    ],
  },
  // Hebreus 11:1
  {
    bookId: 58,
    chapter: 11,
    verse: 1,
    references: [
      {
        targetBookId: 47,
        targetBookName: '2 Coríntios',
        targetChapter: 5,
        targetVerse: 7,
        theme: 'Andar por Fé',
        previewText: 'Porque andamos por fé, e não por vista.',
      },
      {
        targetBookId: 45,
        targetBookName: 'Romanos',
        targetChapter: 8,
        targetVerse: 24,
        theme: 'Esperança que se Vê Não é Esperança',
        previewText: 'Porque em esperança fomos salvos. Ora a esperança que se vê não é esperança...',
      },
    ],
  },
  // Tiago 1:5
  {
    bookId: 59,
    chapter: 1,
    verse: 5,
    references: [
      {
        targetBookId: 20,
        targetBookName: 'Provérbios',
        targetChapter: 2,
        targetVerse: 6,
        theme: 'O Senhor Dá Sabedoria',
        previewText: 'Porque o Senhor dá a sabedoria; da sua boca vêm o conhecimento e o entendimento.',
      },
      {
        targetBookId: 40,
        targetBookName: 'Mateus',
        targetChapter: 7,
        targetVerse: 7,
        theme: 'Pedi e Dar-se-vos-á',
        previewText: 'Pedi, e dar-se-vos-á; buscai, e encontrareis; batei, e abrir-se-vos-á.',
      },
    ],
  },
  // 1 João 1:9
  {
    bookId: 62,
    chapter: 1,
    verse: 9,
    references: [
      {
        targetBookId: 20,
        targetBookName: 'Provérbios',
        targetChapter: 28,
        targetVerse: 13,
        theme: 'Confessar e Alcançar Misericórdia',
        previewText: 'O que encobre as suas transgressões nunca prosperará; mas o que as confessa e deixa, alcançará misericórdia.',
      },
      {
        targetBookId: 19,
        targetBookName: 'Salmos',
        targetChapter: 32,
        targetVerse: 5,
        theme: 'Confissão ao Senhor',
        previewText: 'Confessei-te o meu pecado, e a minha maldade não encobri. Dizia eu: Confessarei ao Senhor...',
      },
    ],
  },
  // Apocalipse 21:4
  {
    bookId: 66,
    chapter: 21,
    verse: 4,
    references: [
      {
        targetBookId: 23,
        targetBookName: 'Isaías',
        targetChapter: 25,
        targetVerse: 8,
        theme: 'A Morte Tragada na Vitória',
        previewText: 'Aniquilará a morte para sempre, e assim enxugará o Senhor Deus as lágrimas de todos os rostos...',
      },
      {
        targetBookId: 46,
        targetBookName: '1 Coríntios',
        targetChapter: 15,
        targetVerse: 54,
        theme: 'Tragada foi a Morte',
        previewText: 'Tragada foi a morte na vitória. Onde está, ó morte, o teu aguilhão?',
      },
    ],
  },
];

const CROSS_REFERENCES_MAP = new Map<string, CrossReference[]>();

for (const item of CROSS_REFERENCES_DATA) {
  const key = `${item.bookId}:${item.chapter}:${item.verse}`;
  CROSS_REFERENCES_MAP.set(key, item.references);
}

export function getCrossReferences(
  bookId: number,
  chapter: number,
  verse: number
): CrossReference[] {
  const key = `${bookId}:${chapter}:${verse}`;
  return CROSS_REFERENCES_MAP.get(key) ?? [];
}

export function hasCrossReferences(
  bookId: number,
  chapter: number,
  verse: number
): boolean {
  return CROSS_REFERENCES_MAP.has(`${bookId}:${chapter}:${verse}`);
}
