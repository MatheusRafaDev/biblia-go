import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { FastifyInstance } from 'fastify';

describe('Fastify Backend API Integration Tests', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Core Infrastructure & Security Headers', () => {
    it('GET /api/health - deve retornar diagnóstico completo e headers de segurança', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/health',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.status).toBe('ok');
      expect(body.service).toBe('biblia-go-server');
      expect(body.database).toBe('ok');
      expect(body.schemaVersion).toBeGreaterThanOrEqual(3);
      expect(body.environment).toBe('test');
      expect(body.uptimeSeconds).toBeGreaterThanOrEqual(0);

      // Security headers check
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(res.headers['x-request-id']).toBeDefined();
    });

    it('deve preservar X-Request-Id fornecido pelo cliente', async () => {
      const customId = 'custom-client-req-999';
      const res = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: {
          'x-request-id': customId,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['x-request-id']).toBe(customId);
    });

    it('GET /api/rota-inexistente - deve retornar 404 padronizado', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/rota-inexistente',
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Not Found');
      expect(body.message).toContain('não encontrada');
    });

    it('CORS deve aceitar origem autorizada e não refletir origem não autorizada', async () => {
      const allowed = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'http://localhost:8081' },
      });
      expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:8081');

      const blocked = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'https://evil-attacker.example.com' },
      });
      expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('Authentication Module (/api/auth)', () => {
    let registeredUserId = '';
    let userToken = '';

    it('POST /api/auth/register - deve rejeitar payload com senha curta', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'João',
          email: 'joao@example.com',
          password: '123', // menos de 6 caracteres
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Dados inválidos');
    });

    it('POST /api/auth/register - deve cadastrar novo usuário e normalizar email em minúsculas', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Dev Back-end',
          email: 'Dev@BibliaGo.com',
          password: 'senhaSegura123',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      registeredUserId = body.user.id;
      userToken = body.token;
      expect(body.user.email).toBe('dev@bibliago.com');
      expect(body.token).toBeDefined();
    });

    it('POST /api/auth/register - deve rejeitar email duplicado independentemente de maiúsculas', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Dev Outro',
          email: 'DEV@BIBLIAGO.COM',
          password: 'outraSenha123',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Email já cadastrado');
    });

    it('POST /api/auth/register - cadastros paralelos com mesmo email devem retornar 201 e 409 (nunca 500)', async () => {
      const payload = {
        name: 'Usuário Paralelo',
        email: 'paralelo@bibliago.com',
        password: 'senhaSegura123',
      };

      const [res1, res2] = await Promise.all([
        app.inject({ method: 'POST', url: '/api/auth/register', payload }),
        app.inject({ method: 'POST', url: '/api/auth/register', payload }),
      ]);

      const statuses = [res1.statusCode, res2.statusCode].sort();
      expect(statuses).toEqual([201, 409]);
    });

    it('POST /api/auth/login - deve autenticar mesmo com variação de caixa no email', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'DEV@BIBLIAGO.COM',
          password: 'senhaSegura123',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.token).toBeDefined();
      expect(body.user.id).toBe(registeredUserId);
    });

    it('POST /api/auth/login - deve rejeitar senha incorreta com 401', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'dev@bibliago.com',
          password: 'senhaErrada',
        },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Email ou senha incorretos');
    });

    it('GET /api/auth/me - deve rejeitar requisição sem token com 401', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(res.statusCode).toBe(401);
    });

    it('GET /api/auth/me - deve autenticar e retornar perfil quando token válido é enviado', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: {
          authorization: `Bearer ${userToken}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.user.id).toBe(registeredUserId);
      expect(body.user.email).toBe('dev@bibliago.com');
      expect(body.user.name).toBe('Dev Back-end');
    });

    it('POST /api/auth/refresh - deve renovar token JWT para usuário autenticado', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        headers: {
          authorization: `Bearer ${userToken}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.token).toBeDefined();
      expect(body.user.id).toBe(registeredUserId);
    });

    it('PATCH /api/auth/password e DELETE /api/auth/me - deve alterar senha e excluir conta com cascata', async () => {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Conta Temporária',
          email: 'temp-delete@bibliago.com',
          password: 'senhaInicial123',
        },
      });
      const { token } = JSON.parse(reg.payload);

      // Rejeita senha atual errada
      const wrongPass = await app.inject({
        method: 'PATCH',
        url: '/api/auth/password',
        headers: { authorization: `Bearer ${token}` },
        payload: { currentPassword: 'errada', newPassword: 'novaSenha456' },
      });
      expect(wrongPass.statusCode).toBe(401);

      // Altera senha com sucesso e recebe token rotacionado
      const okPass = await app.inject({
        method: 'PATCH',
        url: '/api/auth/password',
        headers: { authorization: `Bearer ${token}` },
        payload: { currentPassword: 'senhaInicial123', newPassword: 'novaSenha456' },
      });
      expect(okPass.statusCode).toBe(200);
      const rotatedToken = JSON.parse(okPass.payload).token as string;
      expect(rotatedToken).toBeTruthy();

      // Exclui conta confirmando a nova senha com o token atualizado
      const delRes = await app.inject({
        method: 'DELETE',
        url: '/api/auth/me',
        headers: { authorization: `Bearer ${rotatedToken}` },
        payload: { password: 'novaSenha456' },
      });
      expect(delRes.statusCode).toBe(200);
      expect(JSON.parse(delRes.payload).deleted).toBe(true);

      // Conta removida retorna 404 em /me
      const afterDel = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { authorization: `Bearer ${rotatedToken}` },
      });
      expect(afterDel.statusCode).toBe(404);
    });
  });

  describe('Cloud Sync Module (/api/sync)', () => {
    let testUserId = '';
    let testUserToken = '';

    beforeAll(async () => {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Sync Tester',
          email: 'synctester@bibliago.com',
          password: 'syncPassword123',
        },
      });
      const data = JSON.parse(reg.payload);
      testUserId = data.user.id;
      testUserToken = data.token;
    });

    it('POST /api/sync - deve rejeitar requisição sem token com 401', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        payload: {
          userId: testUserId,
          favorites: [],
          readingProgress: [],
        },
      });

      expect(res.statusCode).toBe(401);
    });

    it('POST /api/sync - deve retornar 404 (não 500) quando usuário do token não existe no banco', async () => {
      const ghostToken = app.jwt.sign({ sub: 'usuario-inexistente-id', name: 'Ghost', email: 'ghost@test.com' });
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: {
          authorization: `Bearer ${ghostToken}`,
        },
        payload: {
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 1,
              chapter: 1,
              verse: 1,
              highlightColor: '#FFF59D',
              note: 'Teste',
            },
          ],
          readingProgress: [],
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('POST /api/sync - deve rejeitar token que tenta sincronizar dados de outro userId (403)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: {
          authorization: `Bearer ${testUserToken}`,
        },
        payload: {
          userId: 'outro_usuario_id_invasor',
          favorites: [],
          readingProgress: [],
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Não autorizado');
    });

    it('POST /api/sync - deve sincronizar atomicamente favoritos e progresso de leitura em transação', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: {
          authorization: `Bearer ${testUserToken}`,
        },
        payload: {
          userId: testUserId,
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 1,
              chapter: 1,
              verse: 1,
              highlightColor: '#FFF59D',
              note: 'Início da criação',
            },
            {
              translationId: 'ACF11',
              bookId: 19,
              chapter: 23,
              verse: 1,
              highlightColor: '#A7F3D0',
              note: 'O Senhor é meu pastor',
            },
          ],
          readingProgress: [
            {
              planId: 'nt_90_days',
              dayNumber: 1,
              isCompleted: true,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.syncedAt).toBeDefined();
      expect(body.cloudState.favorites).toHaveLength(2);
      expect(body.cloudState.readingProgress).toHaveLength(1);
    });

    it('POST /api/sync - deve atualizar favoritos existentes com Last-Write-Wins', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: {
          authorization: `Bearer ${testUserToken}`,
        },
        payload: {
          userId: testUserId,
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 1,
              chapter: 1,
              verse: 1,
              highlightColor: '#FFE0B2', // cor atualizada
              note: 'Anotação atualizada via LWW',
            },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      const updatedFav = body.cloudState.favorites.find(
        (f: { bookId: number; chapter: number; verse: number }) =>
          f.bookId === 1 && f.chapter === 1 && f.verse === 1
      );
      expect(updatedFav.highlightColor).toBe('#FFE0B2');
      expect(updatedFav.note).toBe('Anotação atualizada via LWW');
    });

    it('POST /api/sync - deve respeitar updatedAt do cliente (LWW), propagar exclusões e filtrar por lastSyncedAt', async () => {
      const baseMs = Date.now() + 60_000;
      const tOld = new Date(baseMs).toISOString();
      const tNew = new Date(baseMs + 60_000).toISOString();
      const tDelete = new Date(baseMs + 120_000).toISOString();

      // 1. Grava nota mais recente
      const resNew = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${testUserToken}` },
        payload: {
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 43,
              chapter: 3,
              verse: 16,
              highlightColor: '#FFF59D',
              note: 'Versão mais nova',
              updatedAt: tNew,
            },
          ],
        },
      });
      expect(resNew.statusCode).toBe(200);

      // 2. Tenta sobrescrever com timestamp mais antigo -> deve manter versão mais nova
      const resOld = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${testUserToken}` },
        payload: {
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 43,
              chapter: 3,
              verse: 16,
              highlightColor: '#000000',
              note: 'Versão antiga atrasada',
              updatedAt: tOld,
            },
          ],
        },
      });
      expect(resOld.statusCode).toBe(200);
      const favAfterOld = JSON.parse(resOld.payload).cloudState.favorites.find(
        (f: { bookId: number; chapter: number; verse: number }) =>
          f.bookId === 43 && f.chapter === 3 && f.verse === 16
      );
      expect(favAfterOld.note).toBe('Versão mais nova');

      // 3. Propaga exclusão (tombstone) e verifica filtro incremental com lastSyncedAt
      const resDelete = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${testUserToken}` },
        payload: {
          lastSyncedAt: tNew,
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 43,
              chapter: 3,
              verse: 16,
              highlightColor: null,
              note: null,
              deleted: true,
              updatedAt: tDelete,
            },
          ],
        },
      });
      expect(resDelete.statusCode).toBe(200);
      const deletedState = JSON.parse(resDelete.payload).cloudState.favorites;
      expect(deletedState).toHaveLength(1);
      expect(deletedState[0].bookId).toBe(43);
      expect(deletedState[0].deleted).toBe(true);
    });

    it('POST /api/sync - deve sincronizar planos customizados e histórico de quiz sem duplicar', async () => {
      const playedAt = '2026-07-01T14:00:00.000Z';
      const payload = {
        favorites: [],
        readingProgress: [],
        customPlans: [
          {
            id: 'custom_evangelhos_14',
            title: 'Evangelhos em 14 dias',
            description: 'Leitura focada nos Evangelhos',
            totalDays: 14,
            readings: [{ day: 1, passage: 'Mateus 1-4' }],
            updatedAt: '2026-07-01T14:00:00.000Z',
          },
        ],
        quizScores: [
          {
            category: 'Evangelhos',
            score: 90,
            totalQuestions: 10,
            playedAt,
          },
        ],
      };

      const res1 = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${testUserToken}` },
        payload,
      });
      expect(res1.statusCode).toBe(200);

      // Enviar novamente o mesmo quizScore não deve duplicar
      const res2 = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${testUserToken}` },
        payload,
      });
      expect(res2.statusCode).toBe(200);
      const body2 = JSON.parse(res2.payload);
      expect(body2.cloudState.customPlans).toHaveLength(1);
      expect(body2.cloudState.customPlans[0].id).toBe('custom_evangelhos_14');
      expect(body2.cloudState.quizScores).toHaveLength(1);
      expect(body2.cloudState.quizScores[0].score).toBe(90);
    });

    it('POST /api/sync - deve rejeitar payload com parâmetros inválidos (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: {
          authorization: `Bearer ${testUserToken}`,
        },
        payload: {
          userId: testUserId,
          favorites: [
            {
              translationId: 'ACF11',
              bookId: -1, // bookId inválido negativo
              chapter: 1,
              verse: 1,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Payload de sincronização inválido');
    });
  });

  describe('Semantic Search Module (/api/search/semantic)', () => {
    it('GET /api/search/semantic - deve retornar versículos relevantes com score de similaridade', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/search/semantic?q=ansiedade&limit=3',
      });

      expect(res.statusCode).toBe(200);
      const results = JSON.parse(res.payload);
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results[0].similarityScore).toBeGreaterThan(0.7);
      expect(results[0].bookName).toBeDefined();
      expect(results[0].text).toBeDefined();
      expect(results[0].themeTags).toContain('ansiedade');
    });

    it('GET /api/search/semantic - deve filtrar termos sem correspondência retornando vazio', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/search/semantic?q=termo_completamente_inexistente_xyz',
      });

      expect(res.statusCode).toBe(200);
      const results = JSON.parse(res.payload);
      expect(results).toEqual([]);
    });

    it('GET /api/search/semantic - deve ignorar stopwords e retornar apenas versículos relevantes para "o que é a fé"', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/search/semantic?q=${encodeURIComponent('o que é a fé')}`,
      });

      expect(res.statusCode).toBe(200);
      const results = JSON.parse(res.payload);
      expect(results).toHaveLength(1);
      expect(results[0].bookName).toBe('Hebreus');
      expect(results[0].chapter).toBe(11);
      expect(results[0].verse).toBe(1);
    });

    it('GET /api/search/fts e fallback FTS5 no /semantic - devem localizar versículos indexados no servidor', async () => {
      const ftsRes = await app.inject({
        method: 'GET',
        url: `/api/search/fts?q=${encodeURIComponent('lâmpada pés')}`,
      });
      expect(ftsRes.statusCode).toBe(200);
      const ftsBody = JSON.parse(ftsRes.payload);
      expect(ftsBody.length).toBeGreaterThanOrEqual(1);
      expect(ftsBody[0].bookName).toBe('Salmos');
      expect(ftsBody[0].chapter).toBe(119);
      expect(ftsBody[0].verse).toBe(105);

      const semFallback = await app.inject({
        method: 'GET',
        url: `/api/search/semantic?q=${encodeURIComponent('lâmpada pés')}`,
      });
      expect(semFallback.statusCode).toBe(200);
      const semBody = JSON.parse(semFallback.payload);
      expect(semBody.length).toBeGreaterThanOrEqual(1);
      expect(semBody[0].chapter).toBe(119);
    });

    it('GET /api/search/semantic - deve rejeitar termo vazio com 400', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/search/semantic?q=',
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('AI RAG Biblical Chat (/api/ai/chat)', () => {
    it('POST /api/ai/chat - deve responder dúvida temática com citações precisas e alta confiança', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai/chat',
        payload: {
          question: 'Como vencer o medo e a ansiedade através da oração?',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.answer).toBeDefined();
      expect(body.confidence).toBeGreaterThanOrEqual(0.8);
      expect(body.citations.length).toBeGreaterThan(0);
      expect(body.citations[0].chapter).toBeDefined();
      expect(body.citations[0].verse).toBeDefined();
    });

    it('POST /api/ai/chat - deve retornar resposta honesta de não encontrado para perguntas fora do tema', async () => {
      const offTopicQuestions = [
        'Como fazer um bolo de chocolate',
        'Quem foi o rei Davi?',
        'O que a Bíblia ensina para o meu dia a dia?',
      ];

      for (const question of offTopicQuestions) {
        const res = await app.inject({
          method: 'POST',
          url: '/api/ai/chat',
          payload: { question },
        });

        expect(res.statusCode).toBe(200);
        const body = JSON.parse(res.payload);
        expect(body.citations).toEqual([]);
        expect(body.confidence).toBe(0);
        expect(body.answer.toLowerCase()).toContain('não encontrei');
      }
    });

    it('POST /api/ai/chat - deve rejeitar pergunta vazia ou menor que 2 caracteres com 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai/chat',
        payload: {
          question: 'a',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error).toBe('Requisição inválida');
    });

    it('POST /api/ai/chat - deve usar Gemini RAG quando GEMINI_API_KEY estiver configurada e cair para temático em falha', async () => {
      const previousKey = process.env.GEMINI_API_KEY;
      process.env.GEMINI_API_KEY = 'fake-test-gemini-key';

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: 'Em Filipenses 4:6, Paulo nos encoraja a entregar toda ansiedade a Deus em oração com gratidão.',
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        )
      );

      try {
        const resRag = await app.inject({
          method: 'POST',
          url: '/api/ai/chat',
          payload: { question: 'Como lidar com ansiedade?' },
        });
        expect(resRag.statusCode).toBe(200);
        const bodyRag = JSON.parse(resRag.payload);
        expect(bodyRag.mode).toBe('rag');
        expect(bodyRag.answer).toContain('Filipenses 4:6');
        expect(bodyRag.citations.length).toBeGreaterThan(0);

        // Fallback gracioso quando a API Gemini falha
        fetchSpy.mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }));
        const resFallback = await app.inject({
          method: 'POST',
          url: '/api/ai/chat',
          payload: { question: 'Como lidar com ansiedade?' },
        });
        expect(resFallback.statusCode).toBe(200);
        const bodyFallback = JSON.parse(resFallback.payload);
        expect(bodyFallback.mode).toBe('thematic');
        expect(bodyFallback.citations.length).toBeGreaterThan(0);
      } finally {
        fetchSpy.mockRestore();
        if (previousKey === undefined) {
          delete process.env.GEMINI_API_KEY;
        } else {
          process.env.GEMINI_API_KEY = previousKey;
        }
      }
    });
  });

  describe('Security v2.1: Token Revocation, Password Reset, Sync Extensions & Observability', () => {
    it('PATCH /api/auth/password e POST /api/auth/logout-all devem revogar tokens antigos via token_version', async () => {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Revogação Teste',
          email: 'revogacao@bibliago.com',
          password: 'password123',
        },
      });
      expect(reg.statusCode).toBe(201);
      const tokenDeviceA = JSON.parse(reg.payload).token as string;

      // Segundo dispositivo faz login
      const loginB = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'revogacao@bibliago.com', password: 'password123' },
      });
      const tokenDeviceB = JSON.parse(loginB.payload).token as string;

      // Dispositivo A troca a senha -> recebe novo token e revoga B
      const pwdRes = await app.inject({
        method: 'PATCH',
        url: '/api/auth/password',
        headers: { authorization: `Bearer ${tokenDeviceA}` },
        payload: { currentPassword: 'password123', newPassword: 'newpassword456' },
      });
      expect(pwdRes.statusCode).toBe(200);
      const freshTokenA = JSON.parse(pwdRes.payload).token as string;
      expect(freshTokenA).toBeTruthy();

      // Token antigo do dispositivo B agora deve retornar 401
      const staleCheck = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { authorization: `Bearer ${tokenDeviceB}` },
      });
      expect(staleCheck.statusCode).toBe(401);

      // Token novo do dispositivo A continua válido
      const freshCheck = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { authorization: `Bearer ${freshTokenA}` },
      });
      expect(freshCheck.statusCode).toBe(200);

      // POST /api/auth/logout-all sem keepCurrentSession revoga inclusive o token atual
      const logoutAll = await app.inject({
        method: 'POST',
        url: '/api/auth/logout-all',
        headers: { authorization: `Bearer ${freshTokenA}` },
        payload: { keepCurrentSession: false },
      });
      expect(logoutAll.statusCode).toBe(200);

      const revokedCheck = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { authorization: `Bearer ${freshTokenA}` },
      });
      expect(revokedCheck.statusCode).toBe(401);
    });

    it('POST /api/auth/forgot-password e /reset-password devem redefinir senha com código temporário de uso único', async () => {
      await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Reset Teste',
          email: 'reset@bibliago.com',
          password: 'oldpassword1',
        },
      });

      const forgot = await app.inject({
        method: 'POST',
        url: '/api/auth/forgot-password',
        payload: { email: 'reset@bibliago.com' },
      });
      expect(forgot.statusCode).toBe(200);
      const devResetCode = JSON.parse(forgot.payload).devResetCode as string;
      expect(devResetCode).toBeTruthy();

      const resetRes = await app.inject({
        method: 'POST',
        url: '/api/auth/reset-password',
        payload: {
          email: 'reset@bibliago.com',
          resetCode: devResetCode,
          newPassword: 'resetpassword2',
        },
      });
      expect(resetRes.statusCode).toBe(200);

      // Reuso do mesmo código deve falhar com 400
      const reuseRes = await app.inject({
        method: 'POST',
        url: '/api/auth/reset-password',
        payload: {
          email: 'reset@bibliago.com',
          resetCode: devResetCode,
          newPassword: 'anotherpassword3',
        },
      });
      expect(reuseRes.statusCode).toBe(400);

      // Login com nova senha funciona
      const loginOk = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'reset@bibliago.com', password: 'resetpassword2' },
      });
      expect(loginOk.statusCode).toBe(200);
    });

    it('POST /api/sync - deve sincronizar tags de favoritos, preferências LWW e tombstones de planos customizados', async () => {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Sync Full',
          email: 'syncfull@bibliago.com',
          password: 'password123',
        },
      });
      const token = JSON.parse(reg.payload).token as string;
      const t1 = new Date(Date.now() + 60_000).toISOString();
      const t2 = new Date(Date.now() + 120_000).toISOString();

      const sync1 = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${token}` },
        payload: {
          favorites: [
            {
              translationId: 'ACF11',
              bookId: 19,
              chapter: 23,
              verse: 1,
              highlightColor: '#FDEBB8',
              note: 'Confiança',
              tags: ['Estudo', 'Oração'],
              updatedAt: t1,
            },
          ],
          readingProgress: [],
          customPlans: [
            {
              id: 'custom_temp_plan',
              title: 'Plano Temporário',
              description: 'Teste',
              totalDays: 3,
              readings: [{ day: 1, passage: 'Salmos 1' }],
              deleted: false,
              updatedAt: t1,
            },
          ],
          preferences: {
            themeMode: 'dark',
            translationId: 'ARA',
            fontSize: 22,
            lastBookId: 19,
            lastChapter: 23,
            updatedAt: t1,
          },
        },
      });
      expect(sync1.statusCode).toBe(200);
      const body1 = JSON.parse(sync1.payload);
      expect(body1.cloudState.favorites[0].tags).toEqual(['Estudo', 'Oração']);
      expect(body1.cloudState.preferences.themeMode).toBe('dark');
      expect(body1.cloudState.preferences.fontSize).toBe(22);

      // Deletar plano customizado via tombstone
      const sync2 = await app.inject({
        method: 'POST',
        url: '/api/sync',
        headers: { authorization: `Bearer ${token}` },
        payload: {
          favorites: [],
          readingProgress: [],
          customPlans: [
            {
              id: 'custom_temp_plan',
              deleted: true,
              updatedAt: t2,
            },
          ],
        },
      });
      expect(sync2.statusCode).toBe(200);
      const body2 = JSON.parse(sync2.payload);
      expect(body2.cloudState.customPlans[0].deleted).toBe(true);
    });

    it('GET /api/translations/:id - deve espelhar com ETag/304 e indexar no FTS5 do servidor', async () => {
      const mockVerses = [
        {
          book: 23,
          chapter: 53,
          verse: 5,
          text: 'Mas ele foi ferido pelas nossas transgressões e moído pelas nossas iniquidades.',
        },
      ];
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockVerses), { status: 200 })
      );

      try {
        const res1 = await app.inject({ method: 'GET', url: '/api/translations/ACF11' });
        expect(res1.statusCode).toBe(200);
        const etag = res1.headers['etag'] as string;
        expect(etag).toBeTruthy();
        expect(JSON.parse(res1.payload)).toHaveLength(1);

        // Segunda chamada com If-None-Match retorna 304 sem tocar na rede externa
        const res304 = await app.inject({
          method: 'GET',
          url: '/api/translations/ACF11',
          headers: { 'if-none-match': etag },
        });
        expect(res304.statusCode).toBe(304);
        expect(fetchSpy).toHaveBeenCalledTimes(1);

        // Versículo ingerido agora é encontrado no FTS5 do servidor
        const ftsRes = await app.inject({
          method: 'GET',
          url: '/api/search/fts?q=transgressoes',
        });
        expect(ftsRes.statusCode).toBe(200);
        const ftsHits = JSON.parse(ftsRes.payload);
        expect(ftsHits.some((h: { bookId: number; chapter: number }) => h.bookId === 23 && h.chapter === 53)).toBe(
          true
        );
      } finally {
        fetchSpy.mockRestore();
      }
    });

    it('GET /api/metrics e GET /api/openapi.json devem retornar observabilidade e especificação OpenAPI 3.1', async () => {
      const metricsRes = await app.inject({ method: 'GET', url: '/api/metrics' });
      expect(metricsRes.statusCode).toBe(200);
      const metrics = JSON.parse(metricsRes.payload);
      expect(metrics.requests.total).toBeGreaterThan(0);
      expect(typeof metrics.ai.ragCalls).toBe('number');

      const openApiRes = await app.inject({ method: 'GET', url: '/api/openapi.json' });
      expect(openApiRes.statusCode).toBe(200);
      const spec = JSON.parse(openApiRes.payload);
      expect(spec.openapi).toBe('3.1.0');
      expect(spec.paths['/api/auth/logout-all']).toBeDefined();
      expect(spec.paths['/api/translations/{id}']).toBeDefined();
    });
  });
});
