# Bíblia Go 📖

Aplicativo móvel, web e desktop de estudo e leitura da Bíblia Sagrada em português (`pt-BR`), desenvolvido com estética editorial nobre (papel bíblico natural e ouro sagrado), operação offline-first em SQLite com busca **FTS5**, concordância de traduções, sincronização em nuvem autenticada e Clean Architecture modular.

---

## 🛠️ Stack Tecnológica

- **Framework Mobile/Web**: [Expo (SDK 58)](https://expo.dev) com [Expo Router](https://docs.expo.dev/router/introduction/) (`app/`) e TypeScript em modo estrito (`strict: true`).
- **Desktop**: [Electron](https://www.electronjs.org/) (`electron/main.js`) com trava de instância única.
- **Banco de Dados Local**: [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) com migrações versionadas (`v1`–`v4`), índices compostos, **FTS5** (Full-Text Search) com triggers consistentes via `ON CONFLICT DO UPDATE`, tombstones de sincronização, fila offline persistente e aviso visual em caso de fallback para `:memory:`.
- **Segurança & Sessão**: [expo-secure-store](https://docs.expo.dev/versions/latest/sdk/securestore/) para persistência do token JWT no mobile (com fallback em Web/Electron), logout automático em HTTP `401` e timeout configurável via `AbortController`.
- **Back-end**: [Fastify 5](https://fastify.dev/) + TypeScript + `node:sqlite`, autenticação JWT (`@fastify/jwt` + `bcryptjs`), CORS por lista explícita (`CORS_ORIGINS`), `TRUST_PROXY`, headers de segurança e rate limiting com limite mais rígido nas rotas de autenticação.
- **Estado & Cache**: [TanStack Query v5](https://tanstack.com/query/latest) e [Zustand](https://zustand-demo.pmnd.rs/).
- **Design System & Tipografia Sagrada**: Paleta editorial Oxford/Cambridge com **Papel Bíblico** (`#FAF7F0`), **Ouro Sagrado** (`#9A6726`), tinta **Carvão Profundo** (`#1C1917`) e modo **Vigília Noturna** (`#131211`).
- **Testes & Qualidade**: [Vitest](https://vitest.dev/) com **156 testes automatizados** (38 arquivos entre app e servidor), `tsc --noEmit` e `expo lint`.

---

## 📱 Principais Recursos

### 1. Leitor Bíblico Sagrado & Modo Focado (Zen)
- Tipografia clássica, espaçamento generoso e divisores ornamentais (`✦ ✟ ✦`).
- **Modo Focado (Tela Limpa)** e **Leitor de Áudio Contínuo** versículo a versículo.
- **Salto Rápido em 1 Toque**: referências diretas como `Jo 3:16`, `Sl 23`, `Gn 1`, `Rm 8:28`.
- Marcadores em 4 tons litúrgicos suaves e anotações de estudo salvas localmente.
- Download de traduções para uso offline com validação Zod e controle de status confiável (falhas de download não marcam traduções parciais como baixadas).

### 2. Concordância & Comparação de Traduções
- Comparação simultânea de versículos entre 2 ou 3 versões (`ACF11`, `ARA`, `ARC09`, `TB10`, `KJV`).
- Algoritmo de **diff léxico por palavra** (Longest Common Subsequence — LCS) e índice de similaridade.

### 3. Planos Devocionais & Versículo do Dia
- Planos de leitura pré-configurados e gerador de planos customizados.
- Contagem de sequência (**streak**) baseada em dias consecutivos concluídos.
- Versículo do dia compartilhável e notificações de lembrete diário.

### 4. Busca Textual (FTS5) & Guia Temático das Escrituras
- Busca textual instantânea offline via **FTS5** no SQLite local.
- **Busca por Temas & Momentos** e **Guia Temático** com 12 temas bíblicos curados (`ansiedade`, `paz`, `esperança`, `fé`, `perdão`, `amor`, `provisão`, `propósito`, `sabedoria`, `gratidão`, `consolo` e afins), usando filtro de stopwords em português, correspondência por tokens inteiros e resposta honesta quando não há correspondência.

### 5. Sincronização em Nuvem & Backup Local
- **Sincronização autenticada via JWT** (`POST /api/sync`) com resolução Last-Write-Wins pelo timestamp do cliente (`updatedAt`), propagação de exclusões de favoritos (tombstones) e sincronização incremental (`lastSyncedAt`).
- **Fila offline persistida em SQLite** (`offline_queue`) que sobrevive à reinicialização do app e sincroniza pendências reais com o servidor.
- **Backup & Restauração JSON** validado com Zod e idempotente (reimportar o mesmo backup não duplica pontuações de quiz nem altera IDs existentes).

### 6. Genealogia Sagrada, Personagens & Quiz Bíblico
- Grafo visual de personagens bíblicos em SVG com filtros e galeria ilustrada.
- Quiz bíblico por categoria com histórico e estatísticas de desempenho.

---

## 📂 Arquitetura do Projeto

```text
biblia-go/
├── app/                        # Rotas e layouts do Expo Router
│   ├── _layout.tsx             # Root Layout (QueryClient, SQLite Provider, Auth hydration, alerta :memory:)
│   └── (tabs)/                 # Abas principais (index, compare, plan, quiz, characters)
├── electron/                   # Wrapper desktop Electron
├── server/                     # Back-end Fastify + TypeScript + node:sqlite + Docker
│   ├── Dockerfile              # Build multi-stage com USER node (não-root) e HEALTHCHECK
│   ├── src/
│   │   ├── app.ts              # Fastify, CORS allowlist, trustProxy, JWT, rate limit, health
│   │   ├── config/env.ts       # Validação de ambiente (exige JWT_SECRET forte em produção)
│   │   ├── db/client.ts        # SQLite WAL, schema, tombstones e seed de temas
│   │   ├── modules/            # auth, sync, search, ai
│   │   ├── plugins/            # auditLogger, securityHeaders, rateLimit (com limites por rota)
│   │   └── utils/              # biblicalMatcher, databaseSnapshot, gracefulShutdown
│   └── test/                   # Testes de integração e segurança da API (40 testes)
├── src/
│   ├── features/               # reader, compare, plan, quiz, graph, daily
│   └── shared/                 # api (client + offlineQueue), db (migrations + repos), stores, utils (secureStorage, backupManager)
└── test/                       # Testes unitários do app com Vitest (116 testes)
```

---

## ⚙️ Variáveis de Ambiente

### Servidor (`server/`)
| Variável | Padrão | Descrição |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` ou `production`. |
| `PORT` | `3333` | Porta HTTP do Fastify. |
| `HOST` | `0.0.0.0` | Interface de escuta. |
| `JWT_SECRET` | *(obrigatório em produção)* | Chave secreta de assinatura JWT. Em `production`, deve ter no mínimo **32 caracteres** e não pode usar valores padrão. |
| `CORS_ORIGINS` | `http://localhost:8081,...` (dev) | Lista de origens permitidas separadas por vírgula (ex.: `https://app.seudominio.com`). |
| `TRUST_PROXY` | `false` (`true` no Docker) | Habilita leitura correta do IP real atrás de proxy reverso para o rate limit. |
| `DATABASE_PATH` | `biblia_go_server.db` | Caminho do arquivo SQLite do servidor. |

### Aplicativo (Expo)
| Variável | Padrão | Descrição |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Automático (`hostUri` / `10.0.2.2` / `localhost:3333/api`) | URL base da API Fastify (ex.: `http://192.168.0.10:3333/api` ou `https://api.seudominio.com/api`). |

---

## 🚀 Como Executar

### 1. Aplicativo Mobile / Web / Desktop
```bash
# Instalar dependências
npm install

# Verificação de tipos, lint e todos os testes (App + Back-end)
npm run typecheck
npm run lint
npm test

# Iniciar servidor Expo (pressione w para Web, a para Android, i para iOS)
npx expo start

# Executar aplicativo Desktop (Electron)
npm run desktop
```

> **Nota para builds nativos:** o projeto usa `expo-secure-store` e `expo-sqlite`. Para builds nativos customizados fora do Expo Go, execute `npx expo run:android`, `npx expo run:ios` ou `npx eas-cli@latest build --profile development`.

### 2. Back-end Fastify (Node 24+ / Docker)
```bash
# Instalar dependências do servidor
npm install --prefix server

# Rodar o servidor em desenvolvimento local
npm run server:dev

# Rodar os testes do servidor
npm run server:test

# Build TypeScript do servidor
npm run server:build
```

#### Subir com Docker Compose
Defina um `JWT_SECRET` forte antes de subir o container (o `docker-compose.yml` recusa subir sem ele):

```bash
# Linux / macOS
JWT_SECRET="$(openssl rand -hex 32)" CORS_ORIGINS="http://localhost:8081" docker compose up --build

# PowerShell (Windows)
$env:JWT_SECRET = -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
$env:CORS_ORIGINS = "http://localhost:8081"
docker compose up --build
```

### Endpoints da API (`http://localhost:3333/api`)
- `GET  /api/health` — Diagnóstico da API e do banco SQLite
- `POST /api/auth/register` — Cadastro de usuário com hash `bcryptjs`, tratamento de conflito `409` e token JWT (rate limit dedicado)
- `POST /api/auth/login` — Autenticação e emissão de JWT (rate limit dedicado)
- `GET  /api/auth/me` — Perfil do usuário autenticado (**requer JWT**)
- `POST /api/sync` — Sincronização em nuvem de favoritos (com tombstones) e progresso de leitura usando `updatedAt` do cliente e `lastSyncedAt` (**requer JWT**)
- `GET  /api/search/semantic?q=fé` — Busca temática com filtro de stopwords e pontuação de relevância
- `POST /api/ai/chat` — Guia temático baseado nos 12 temas bíblicos curados com citações exatas e fallback honesto quando fora do tema

---

## 🗺️ Próximos Passos Evolutivos

- Integrar RAG generativo real (ex.: Gemini API) sobre os versículos recuperados no `POST /api/ai/chat`.
- Migrar a busca do servidor para FTS5 ou embeddings vetoriais sobre o texto bíblico completo.
- Versionar o esquema do banco do servidor com migrações dedicadas (similar ao app).
