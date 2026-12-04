# Bíblia Go 📖

Aplicativo móvel, web e desktop de estudo e leitura da Bíblia Sagrada em português (`pt-BR`), projetado sob o sistema visual **Edição Sagrada v2.0** com filosofia **100% local e autossuficiente**: a Bíblia completa já vem embutida no pacote do aplicativo e todos os recursos funcionam offline no dispositivo, sem precisar de conta, e-mail, internet ou API externa.

---

## 🎨 Design System — Edição Sagrada v2.0

- **Tipografia editorial embutida**: `Newsreader` para escrituras e títulos, combinada com `Nunito` para controles e interface.
- **Paletas WCAG AA**:
  - **Papel (Claro)**: fundo `#FAF7F0`, texto `#1C1917`, texto secundário `#6F665A`, ouro litúrgico `#8A5A1B` e vinho red-letter `#7A2E3A`.
  - **Vigília (Escuro)**: fundo `#131211`, texto `#F2ECE1`, texto secundário `#968D80`, ouro `#D9B554` e vinho `#E08A93`.
- **Navegação em 5 abas**: `Hoje · Bíblia · Planos · Explorar · Perfil`, com ferramentas avançadas (`Comparar`, `Quiz` e `Linhagens`) acessíveis a partir do hub **Explorar**.

---

## 📱 Principais Recursos (100% Locais)

### 1. Bíblia Completa Embutida no Pacote
- Traduções completas **ACF11** (31.102 versículos) e **ARA** (31.097 versículos) empacotadas localmente em `assets/bibles/` — todos os 66 livros e 1.189 capítulos disponíveis imediatamente sem internet.
- Suporte para importar traduções extras a partir de arquivos `.json` locais diretamente do aparelho.

### 2. Leitor Bíblico Sagrado & Áudio Nativo
- Lista virtualizada (`FlatList`) preparada para capítulos extensos (como Salmo 119), com navegação por **gesto lateral (swipe)** entre capítulos.
- **Leitor de Áudio Contínuo** versículo a versículo usando `expo-speech` nativo (com fallback para Web Speech) e **auto-scroll sincronizado**.
- **Seleção múltipla de versículos** (toque longo) para copiar trechos completos, destacar em lote ou gerar links `bibliago://bible/...`.
- **Palavras de Jesus (Red-Letter)** nos quatro Evangelhos, **Modo Focado (Zen)**, 4 tons litúrgicos de marcação, anotações e **tags de estudo** (`#Estudo`, `#Oração`, `#Promessa`, `#Sermão`, `#Devocional`).

### 3. Busca Textual FTS5 & Guia Bíblico Local
- Busca instantânea 100% offline via **SQLite FTS5** com filtro por **Toda a Bíblia / Antigo Testamento / Novo Testamento**, **destaque visual (highlight)** do termo encontrado, **salto direto por referência** (`Jo 3:16`, `Sl 23`, `Gn 1`) e **histórico local de buscas recentes**.
- **Guia Bíblico Local** e **Temas & Momentos** com 20 temas bíblicos curados, filtro de stopwords em português e consulta integrada ao índice FTS5 local.

### 4. Concordância, Planos, Quiz & Linhagens
- **Comparar Versões**: comparação lado a lado entre traduções locais (`ACF11` e `ARA` já prontas offline) com diff léxico por palavra (LCS) e índice de similaridade.
- **Planos Devocionais**: planos pré-configurados, gerador e exclusão de planos personalizados, contagem de constância (**streak** consecutivo) e lembrete diário local.
- **Quiz Bíblico & Linhagens**: quiz por categoria com histórico local e grafo interativo de personagens bíblicos em SVG.

### 5. Perfil Local, Atividade Mensal & Backup v2 por Arquivo `.json`
- **Perfil Local**: nome editável e preferências salvas no SQLite do aparelho, sem criação de conta ou envio de dados para terceiros.
- **Atividade do Mês**: acompanha capítulos lidos, livros visitados e dias ativos no mês.
- **Backup & Restauração v2 (`.json`)**: exportação e importação em 1 toque via seletor de arquivos do dispositivo (compatível com backups v1 e v2), preservando favoritos, notas, tags, planos personalizados, progresso, quiz, histórico mensal e configurações.

---

## 🛠️ Stack Tecnológica

- **Mobile & Web**: [Expo (SDK 58)](https://expo.dev) com [Expo Router](https://docs.expo.dev/router/introduction/), React Native, TypeScript (`strict: true`) e configuração de empacotamento nativo (`eas.json`).
- **Desktop**: [Electron](https://www.electronjs.org/) (`electron/main.js`) com suporte a bundle estático de produção e trava de instância única.
- **Persistência & Recursos Nativos**: `expo-sqlite` (migrações versionadas `v1`–`v5`, FTS5), `expo-speech`, `expo-notifications`, `expo-file-system`, `expo-sharing` e `expo-document-picker`.
- **Estado & Cache**: [TanStack Query v5](https://tanstack.com/query/latest) e [Zustand](https://zustand-demo.pmnd.rs/).
- **Qualidade**: [Vitest](https://vitest.dev/), verificação estrita de tipos (`tsc`) e lint (`expo lint`).

---

## 📂 Arquitetura do Projeto

```text
biblia-go/
├── app/                        # Rotas Expo Router (abas + deep links bibliago://bible/...)
│   ├── _layout.tsx             # Root Layout (QueryClient, SQLite, instalação local da Bíblia)
│   ├── (tabs)/                 # Abas (Hoje, Bíblia, Planos, Explorar, Perfil) + ferramentas
│   └── bible/                  # Rotas de deep link por livro/capítulo/versículo
├── assets/
│   └── bibles/                 # Traduções completas embutidas offline (ACF11.json e ARA.json)
├── electron/                   # Wrapper desktop Electron (produção estática + splash v2.0)
├── src/
│   ├── features/               # home, reader, plan, explore, profile, compare, quiz, graph, daily
│   └── shared/                 # db (migrations v1–v5 + repos), stores, constants, utils (backup v2, local matcher, deep links, speech, file helper)
└── test/                       # Testes automatizados com Vitest
```
