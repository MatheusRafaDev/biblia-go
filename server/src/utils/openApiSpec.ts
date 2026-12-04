export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Bíblia Go API',
      version: '2.1.0',
      description: 'API REST do Bíblia Go — autenticação com revogação de sessão, sincronização LWW, busca FTS5, espelho de traduções e RAG bíblico.',
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths: {
      '/api/health': { get: { summary: 'Status da API, schema SQLite e uptime' } },
      '/api/metrics': { get: { summary: 'Métricas de requisições, latência e uso de RAG' } },
      '/api/auth/register': { post: { summary: 'Cadastro de conta e emissão de JWT' } },
      '/api/auth/login': { post: { summary: 'Autenticação e emissão de JWT' } },
      '/api/auth/refresh': { post: { summary: 'Renovação silenciosa de JWT', security: [{ bearerAuth: [] }] } },
      '/api/auth/me': {
        get: { summary: 'Perfil do usuário autenticado', security: [{ bearerAuth: [] }] },
        delete: { summary: 'Exclusão permanente da conta e dados em cascata', security: [{ bearerAuth: [] }] },
      },
      '/api/auth/password': {
        patch: { summary: 'Alteração de senha com revogação de sessões antigas', security: [{ bearerAuth: [] }] },
      },
      '/api/auth/logout-all': {
        post: { summary: 'Revoga todos os tokens ativos do usuário (incrementa token_version)', security: [{ bearerAuth: [] }] },
      },
      '/api/auth/forgot-password': { post: { summary: 'Solicita código temporário de redefinição de senha' } },
      '/api/auth/reset-password': { post: { summary: 'Redefine senha usando código temporário válido' } },
      '/api/sync': {
        post: {
          summary: 'Sincronização LWW de favoritos (tags/tombstones), progresso, planos customizados, quiz e preferências',
          security: [{ bearerAuth: [] }],
        },
      },
      '/api/search/semantic': { get: { summary: 'Busca temática com fallback FTS5' } },
      '/api/search/fts': { get: { summary: 'Busca textual direta via SQLite FTS5' } },
      '/api/ai/chat': { post: { summary: 'Guia bíblico com Gemini RAG opcional ou fallback temático' } },
      '/api/translations/{id}': { get: { summary: 'Espelho/cache de traduções bíblicas com ETag' } },
    },
  };
}
