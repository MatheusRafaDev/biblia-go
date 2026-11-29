# Bíblia Go 📖

Aplicativo móvel e web profissional de estudo e leitura da Bíblia Sagrada em português (pt-BR), desenvolvido com estética editorial nobre (papel bíblico natural e ouro sagrado), alta performance offline, SQLite local com índices rápidos e FTS5, concordância de traduções e Clean Architecture modular.

---

## 🛠️ Stack Tecnológica

- **Framework**: [Expo (SDK 58)](https://expo.dev) com [Expo Router](https://docs.expo.dev/router/introduction/) (File-based routing) e TypeScript em modo estrito (`strict: true`).
- **Banco de Dados Local**: [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) com migrações versionadas, índices compostos e **FTS5** (Full-Text Search) com fallback tolerante a falhas no WebAssembly.
- **Gerenciamento de Estado Remoto e Cache**: [TanStack Query v5](https://tanstack.com/query/latest) para sincronização e cache de requisições.
- **Estado Global Leve**: [Zustand](https://zustand-demo.pmnd.rs/) para preferências de leitura e histórico recente.
- **Design System & Tipografia Sagrada**: Paleta editorial Oxford/Cambridge com **Papel Bíblico** natural (`#FAF7F0`), **Ouro Sagrado** polido (`#9A6726`), tinta **Carvão Profundo** (`#1C1917`) e modo **Vigília Noturna** à luz de velas (`#131211`), com tipografia serifada clássica (`Georgia / serif`) e proporção áurea de entrelinhas (1.78x).
- **Resiliência & Confiabilidade**: `ErrorBoundary` global nativo, fallback offline com fila de sincronização automática e zero erros de tipagem.
- **Testes & Qualidade**: [Vitest](https://vitest.dev/) com 109 testes automatizados (mobile + backend) e [ESLint](https://eslint.org/) contínuo.

---

## 📱 Principais Recursos

### 1. Leitor Bíblico Sagrado & Modo Focado (Zen)
- Tipografia clássica, espaçamento generoso e divisores ornamentais sagrados (`✦ ✟ ✦`).
- **Modo Focado (Tela Limpa)**: Oculte menus para uma experiência de imersão total na Palavra.
- **Leitor de Áudio Contínuo**: Acompanhe a leitura com barra de progresso dourada versículo a versículo e ajuste de velocidade.
- **Salto Rápido em 1 Toque**: Digite referências diretas (ex: `Jo 3:16`, `Sl 23`, `Gn 1`, `Rm 8:28`) para navegar instantaneamente ao texto sagrado.
- Marcadores em 4 tons litúrgicos suaves (Ouro, Oliva, Celeste, Coral) e anotações teológicas salvas localmente.

### 2. Concordância & Comparação de Traduções
- Comparação simultânea de versículos entre 2 ou 3 versões (ACF11, ARA, KJV, TB10).
- Algoritmo de **diff léxico por palavra** (Longest Common Subsequence - LCS) destacando diferenças com elegância.
- Análise de vocabulário comum e índice percentual de similaridade textual.

### 3. Planos Devocionais & Versículo do Dia
- Planos de leitura pré-configurados e geração de planos customizados por livros ou testamentos.
- Versículo do dia com reflexão pastoral e oração diária compartilhável em 1 toque.
- Notificações de lembrete diário e acompanhamento de constância na leitura da Palavra.

### 4. Estudo Bíblico & Temas Doutrinários
- Guia teológico abrangente sobre Graça e Salvação, Amor Divino (Ágape), Oração e Fé, e Sabedoria.
- Desafios e perguntas bíblicas com fundamentação direta nos livros sagrados.

### 5. Genealogia Sagrada & Personagens Ilustrados
- Linhagem bíblica ilustrada mapeando a linhagem messiânica de Adão a Jesus Cristo.
- Grafo visual com arestas em filigrana dourada e galeria ilustrada com dados canônicos e versículos-chave.

---

## 📂 Arquitetura do Projeto

```text
biblia-go/
├── app/                        # Rotas e layouts do Expo Router
│   ├── _layout.tsx             # Root Layout (QueryClient, SQLite Provider, Fontes)
│   └── (tabs)/                 # Abas principais
│       ├── _layout.tsx         # Tab Bar customizada (5 abas)
│       ├── index.tsx           # Aba 1: Leitor
│       ├── compare.tsx         # Aba 2: Comparador de Traduções
│       ├── plan.tsx            # Aba 3: Planos de Leitura
│       ├── quiz.tsx            # Aba 4: Quiz Bíblico
│       └── characters.tsx      # Aba 5: Grafo de Genealogias
├── src/
│   ├── features/               # Módulos organizados por feature
│   │   ├── reader/             # Leitor, busca FTS5, favoritos e notas
│   │   ├── compare/            # Comparador lado a lado com diff
│   │   ├── plan/               # Planos de leitura e notificações
│   │   ├── quiz/               # Quiz e histórico
│   │   └── graph/              # Grafo de personagens em SVG
│   └── shared/                 # Código compartilhado entre features
│       ├── api/                # Cliente tipado preparado para a Fase 2 (RAG, busca vetorial)
│       ├── components/         # Card, Header, FeedbackStates
│       ├── constants/          # Cores, tema pastel, livros canônicos
│       ├── db/                 # Repositórios SQLite, migrations e tipos
│       ├── hooks/              # useTheme, useDebounce
│       ├── stores/             # useReaderStore (Zustand)
│       └── utils/              # textDiff (algoritmo LCS por palavra)
└── test/                       # Suíte de testes unitários com Vitest
```

---

## 🚀 Como Executar

### 1. Aplicativo Mobile / Web (Expo)
```bash
# Instalar dependências
npm install

# Rodar todos os testes unitários (Mobile + Back-end)
npm test

# Iniciar o servidor de desenvolvimento Expo
npx expo start
```
- Pressione `w` para rodar na versão **Web**.
- Pressione `a` para abrir no emulador **Android**.
- Pressione `i` para abrir no simulador **iOS**.

### 2. Back-end Fastify (Node + TypeScript + Docker)
```bash
# Rodar o servidor em desenvolvimento local
npm run server:dev

# Rodar os testes de integração da API Fastify
npm run server:test

# Build TypeScript do servidor
npm run server:build

# Subir com Docker Compose
docker compose up --build
```
A API estará disponível em `http://localhost:3333/api` com os endpoints:
- `GET  /api/health` — Health check da API
- `POST /api/auth/register` — Cadastro de usuário com hash bcrypt e token JWT
- `POST /api/auth/login` — Autenticação e emissão de JWT
- `GET  /api/auth/me` — Perfil do usuário logado (protegido por JWT)
- `POST /api/sync` — Sincronização em nuvem de favoritos e progresso de leitura
- `GET  /api/search/semantic?q=ansiedade` — Busca semântica por temas com pontuação de similaridade
- `POST /api/ai/chat` — Assistente bíblico RAG com respostas fundamentadas e citações exatas de versículos

---

## 🔮 Fase 2 (Prontidão de Arquitetura)

O módulo `src/shared/api/` já inclui os contratos Zod e a camada cliente preparados para integração com:
- **Back-end próprio em Fastify + Node/TS com Docker**.
- **Busca Semântica Vetorial** com embeddings.
- **Chat com IA contextual (RAG)** que responde dúvidas bíblicas citando sempre o versículo de origem.
- **Sincronização em nuvem** do progresso de leitura e favoritos entre múltiplos aparelhos via JWT.
