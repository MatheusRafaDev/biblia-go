# Bíblia Go 📖

Aplicativo móvel, web e desktop de estudo e leitura da Bíblia Sagrada em português (`pt-BR`), projetado sob o sistema visual **Edição Sagrada v2.0**, com operação offline-first em SQLite, busca textual **FTS5**, áudio nativo, concordância de traduções, guia temático com RAG opcional e sincronização em nuvem autenticada.

---

## 🎨 Design System — Edição Sagrada v2.0

- **Tipografia editorial**: `Newsreader` para escrituras e títulos de exibição, combinada com `Nunito` para interface e controles.
- **Paletas WCAG AA**:
  - **Papel (Claro)**: fundo `#FAF7F0`, texto `#1C1917`, texto secundário `#6F665A`, ouro litúrgico `#8A5A1B` e vinho red-letter `#7A2E3A`.
  - **Vigília (Escuro)**: fundo `#131211`, texto `#F2ECE1`, texto secundário `#968D80`, ouro `#D9B554` e vinho `#E08A93`.
- **Navegação em 5 abas**: `Hoje · Bíblia · Planos · Explorar · Perfil`, com ferramentas avançadas (`Comparar`, `Quiz` e `Linhagens`) acessíveis a partir do hub **Explorar**.

---

## 📱 Principais Recursos

### 1. Hoje (Devocional Diário)
- Versículo do dia com reprodução em áudio, compartilhamento em cartão e atalho direto para o capítulo completo.
- Retomada rápida da última leitura, acompanhamento de sequência (**streak** por dias consecutivos) e acesso ao plano ativo.

### 2. Leitor Bíblico Sagrado & Modo Focado (Zen)
- Tipografia clássica com ajuste de tamanho e espaçamento, **Modo Focado (Tela Limpa)** e **Leitor de Áudio Contínuo** versículo a versículo usando `expo-speech` nativo (com fallback para Web Speech).
- **Auto-scroll sincronizado**: rola suavemente até o versículo-alvo (busca, favoritos, referências cruzadas) e acompanha o versículo em narração durante o áudio.
- **Palavras de Jesus (Red-Letter)**: mapa estruturado de referências nos quatro Evangelhos (Mateus, Marcos, Lucas e João).
- **Salto Rápido em 1 Toque** (`Jo 3:16`, `Sl 23`, `Gn 1`, `Rm 8:28`), 4 tons litúrgicos de marcação, anotações locais e download confiável de traduções para uso offline.

### 3. Concordância & Comparação de Traduções
- Comparação simultânea entre 2 ou 3 traduções (`ACF11`, `ARA`, `ARC09`, `TB10`, `KJV`).
- Algoritmo de **diff léxico por palavra** (Longest Common Subsequence — LCS) e índice de similaridade.

### 4. Planos Devocionais, Quiz & Linhagens
- Planos pré-configurados e gerador de planos personalizados sincronizados na nuvem.
- Quiz bíblico por categoria com histórico deduplicado e métricas de desempenho.
- Grafo interativo de personagens e linhagens bíblicas em SVG com filtros e galeria.

### 5. Busca Textual (FTS5) & Guia Bíblico (RAG / Temático)
- Busca instantânea offline via **FTS5** no SQLite do aplicativo e busca **FTS5** no servidor (`GET /api/search/fts`) com fallback automático em `GET /api/search/semantic`.
- **Guia Bíblico** (`POST /api/ai/chat`) que combina os 12 temas curados com recuperação FTS5: quando configurado com `GEMINI_API_KEY`, gera respostas fundamentadas exclusivamente nos versículos recuperados (**RAG**); sem chave configurada, opera em modo transparente de busca temática com filtro de stopwords e resposta honesta fora do tema.

### 6. Sincronização em Nuvem, Backup & Gestão de Conta
- **Sincronização autenticada via JWT** (`POST /api/sync`) com resolução Last-Write-Wins pelo `updatedAt` do cliente, propagação de exclusões (tombstones), sincronização incremental (`lastSyncedAt`) e cobertura completa de favoritos, progresso de leitura, planos personalizados e histórico do quiz.
- **Fila offline persistida em SQLite** (`offline_queue`) drenada automaticamente ao abrir o app, retornar ao foreground ou reconectar à rede, com renovação silenciosa de sessão (`POST /api/auth/refresh`).
- **Segurança da Conta no Perfil**: alteração de senha (`PATCH /api/auth/password`), exclusão permanente de conta com cascata (`DELETE /api/auth/me`) e backup/restauração JSON validado com Zod e idempotente.

---

## 🛠️ Stack Tecnológica

- **Mobile & Web**: [Expo (SDK 58)](https://expo.dev) com [Expo Router](https://docs.expo.dev/router/introduction/), React Native e TypeScript (`strict: true`).
- **Desktop**: [Electron](https://www.electronjs.org/) (`electron/main.js`) com trava de instância única.
- **Persistência & Áudio Local**: `expo-sqlite` (migrações versionadas `v1`–`v4`, FTS5 e fila offline), `expo-secure-store` (persistência segura do JWT), `expo-speech` e `expo-notifications`.
- **Estado & Cache**: [TanStack Query v5](https://tanstack.com/query/latest) e [Zustand](https://zustand-demo.pmnd.rs/).
- **Back-end**: [Fastify 5](https://fastify.dev/) + TypeScript + `node:sqlite` com migrações versionadas (`schema_version` `v1`–`v3`), FTS5, autenticação JWT (`@fastify/jwt` + `bcryptjs`), CORS por lista explícita, `TRUST_PROXY`, headers de segurança e rate limiting com limite reforçado em autenticação.
- **Qualidade & CI**: [Vitest](https://vitest.dev/) com **168 testes automatizados** (42 arquivos entre app e servidor, sendo 45 testes de integração/segurança da API), verificação estrita de tipos, lint e pipeline GitHub Actions.

---

## 📂 Arquitetura do Projeto

```text
biblia-go/
├── app/                        # Rotas do Expo Router
│   ├── _layout.tsx             # Root Layout (QueryClient, SQLite, Auth refresh, auto-sync, fontes)
│   └── (tabs)/                 # Abas (index/Hoje, read, plan, explore, profile) + telas secundárias
├── electron/                   # Wrapper desktop Electron
├── server/                     # Back-end Fastify + TypeScript + node:sqlite + Docker
│   ├── Dockerfile              # Build multi-stage não-root com HEALTHCHECK
│   ├── src/
│   │   ├── app.ts              # Fastify, CORS allowlist, trustProxy, JWT, rate limit, /api/health
│   │   ├── config/env.ts       # Validação de ambiente (JWT_SECRET, CORS_ORIGINS, GEMINI_API_KEY)
│   │   ├── db/                 # client.ts e migrations.ts (v1–v3, FTS5, planos, quiz, temas)
│   │   ├── modules/            # auth, sync, search, ai
│   │   ├── plugins/            # auditLogger, securityHeaders, rateLimit
│   │   └── utils/              # biblicalMatcher, geminiRag, databaseSnapshot, gracefulShutdown
│   └── test/                   # Testes de integração e segurança da API (45 testes)
├── src/
│   ├── features/               # home, reader, plan, explore, profile, compare, quiz, graph, daily
│   └── shared/                 # api (client, offlineQueue, syncOrchestrator), db, stores, constants, utils
└── test/                       # Testes unitários e de componentes do app com Vitest
```

---

## 🔌 Endpoints da API

- `GET    /api/health` — Diagnóstico da API, versão do schema e status do banco SQLite
- `POST   /api/auth/register` — Cadastro de usuário com hash `bcryptjs`, tratamento de conflito `409` e emissão de JWT
- `POST   /api/auth/login` — Autenticação e emissão de JWT
- `POST   /api/auth/refresh` — Renovação silenciosa de sessão (**requer JWT**)
- `GET    /api/auth/me` — Dados do perfil autenticado (**requer JWT**)
- `PATCH  /api/auth/password` — Alteração de senha com validação da senha atual (**requer JWT**)
- `DELETE /api/auth/me` — Exclusão permanente da conta e dos dados vinculados (**requer JWT**)
- `POST   /api/sync` — Sincronização bidirecional de favoritos (com tombstones), progresso de leitura, planos personalizados e histórico do quiz (**requer JWT**)
- `GET    /api/search/semantic` — Busca temática por relevância com fallback FTS5
- `GET    /api/search/fts` — Busca textual direta no índice FTS5 do servidor
- `POST   /api/ai/chat` — Guia bíblico com RAG via Gemini (quando configurado) ou fallback temático com citações exatas
