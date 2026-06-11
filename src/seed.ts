// Popula o cofre local com uma narrativa cross-surface real, pra demo/dev.
// Mostra os 3 eixos: como entrou (manual/auto/import), o que é (kind),
// de onde veio (source/session) e a quê se conecta (refs).
//
// Uso: npm run seed

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ContextEntry, SessionEntry } from "./types.js";
import { resolveDataFile } from "./storage/paths.js";
import { PROJECT_ID as PROJECT } from "./config.js";
const t = (iso: string) => new Date(iso).toISOString();

const entries: ContextEntry[] = [
  {
    id: "import-claudemd",
    projectId: PROJECT,
    source: "code",
    session: "import · CLAUDE.md",
    capture: "import",
    kind: "preference",
    title: "Design minimalista, premium, muito espaço em branco",
    value:
      "Preferência de design do Artur, importada do CLAUDE.md: visual minimalista e premium é o diferencial competitivo. Caprichar sempre que criar UI.",
    createdAt: t("2026-05-28T08:40:00"),
    updatedAt: t("2026-05-28T08:40:00"),
  },
  {
    id: "import-stack",
    projectId: PROJECT,
    source: "code",
    session: "import · CLAUDE.md",
    capture: "import",
    kind: "fact",
    title: "Stack padrão: Next.js, TS, Supabase, Vercel, Stripe",
    value:
      "Fato importado do CLAUDE.md: stack padrão do Artur. Código, nomes e commits em inglês; conversa em PT-BR.",
    createdAt: t("2026-05-28T08:41:00"),
    updatedAt: t("2026-05-28T08:41:00"),
  },
  {
    id: "chat-arch",
    projectId: PROJECT,
    source: "chat",
    session: "chat · 28 mai",
    capture: "manual",
    kind: "decision",
    title: "Arquitetura: servidor MCP + memória por projeto",
    value:
      "Um servidor MCP central expõe ler/gravar contexto, escopado por projeto. Cada superfície do Claude conecta no mesmo cofre. Nunca misturar projetos.",
    refs: ["import-stack"],
    createdAt: t("2026-05-28T09:12:00"),
    updatedAt: t("2026-05-28T09:12:00"),
  },
  {
    id: "chat-posicionamento",
    projectId: PROJECT,
    source: "chat",
    session: "chat · 28 mai",
    capture: "auto",
    kind: "note",
    title: "Posicionamento: reputação, foco no gap cross-surface",
    value:
      "Não é negócio-com-fosso. Memória dentro do Code/Chat já é nativa — o gap real é o cérebro compartilhado ENTRE superfícies. Diferencial = UX/design.",
    refs: ["chat-arch"],
    createdAt: t("2026-05-28T09:31:00"),
    updatedAt: t("2026-05-28T09:31:00"),
  },
  {
    id: "cowork-rls",
    projectId: PROJECT,
    source: "cowork",
    session: "cowork · pesquisa RLS",
    capture: "manual",
    kind: "finding",
    title: "Pesquisa: RLS no Supabase para single-user",
    value:
      "Para a Fatia 1 (single-user), manter RLS ligado mas operar via service-role no servidor. Não expor anon key com escrita. Política pública só quando houver auth.",
    refs: ["chat-arch"],
    createdAt: t("2026-05-28T14:05:00"),
    updatedAt: t("2026-05-28T14:05:00"),
  },
  {
    id: "cowork-connector",
    projectId: PROJECT,
    source: "cowork",
    session: "cowork · pesquisa conectores",
    capture: "manual",
    kind: "finding",
    title: "Cowork aceita custom connector via HTTPS",
    value:
      "Cowork/Desktop conecta num endpoint MCP remoto por URL HTTPS (custom connector). Conectores remotos exigem plano pago. stdio só serve local.",
    createdAt: t("2026-05-28T15:20:00"),
    updatedAt: t("2026-05-28T15:20:00"),
  },
  {
    id: "code-impl-core",
    projectId: PROJECT,
    source: "code",
    session: "code · impl Fatia 1",
    capture: "manual",
    kind: "task",
    title: "Implementar storage + 3 tools MCP",
    value:
      "Continuando a arquitetura decidida no Chat: storage com saveContext/searchContext/listContext e as tools salvar/buscar/listar sobre stdio.",
    refs: ["chat-arch"],
    createdAt: t("2026-05-29T10:02:00"),
    updatedAt: t("2026-05-29T10:02:00"),
  },
  {
    id: "code-state-typecheck",
    projectId: PROJECT,
    source: "code",
    session: "code · impl Fatia 1",
    capture: "auto",
    kind: "fact",
    title: "Backend com typecheck limpo (stdio)",
    value:
      "storage + tools + servidor stdio implementados; tsc --noEmit passa. Driver local (arquivo JSON) ativo; Supabase como driver alternativo por env.",
    refs: ["code-impl-core"],
    createdAt: t("2026-05-29T11:40:00"),
    updatedAt: t("2026-05-29T11:40:00"),
  },
  {
    id: "code-task-rls",
    projectId: PROJECT,
    source: "code",
    session: "code · impl Fatia 1",
    capture: "manual",
    kind: "task",
    title: "Aplicar política RLS na tabela contexts",
    value:
      "Usando a pesquisa do Cowork como referência: RLS ligado + service-role no servidor para a Fatia 1. Revisar antes de abrir endpoint remoto.",
    refs: ["cowork-rls"],
    createdAt: t("2026-05-29T12:15:00"),
    updatedAt: t("2026-05-29T12:15:00"),
  },
  {
    id: "code-decision-escopo",
    projectId: PROJECT,
    source: "code",
    session: "code · impl Fatia 1",
    capture: "manual",
    kind: "decision",
    title: "Fatia 1 = Code ↔ Cowork; Chat depois",
    value:
      "Fechado: 2 superfícies primeiro. O connector remoto (achado no Cowork) é o gargalo, então shipar v0 local primeiro e atacar o remoto em seguida.",
    refs: ["chat-posicionamento", "cowork-connector"],
    createdAt: t("2026-05-29T12:48:00"),
    updatedAt: t("2026-05-29T12:48:00"),
  },
  {
    id: "chat-import-feature",
    projectId: PROJECT,
    source: "chat",
    session: "chat · 29 mai",
    capture: "manual",
    kind: "decision",
    title: "Atacar import + handoff (dores do issue #30675)",
    value:
      "Pesquisa no GitHub/Reddit confirmou: a dor #1 é o handoff ('continue no Cowork') e trazer o que já existe (CLAUDE.md, .claude/, chats). Foco aí.",
    refs: ["chat-posicionamento"],
    createdAt: t("2026-05-29T16:30:00"),
    updatedAt: t("2026-05-29T16:30:00"),
  },
];

const sessions: SessionEntry[] = [
  {
    id: "2026-05-28-pesquisa-ligacao-cross-surface",
    projectId: PROJECT,
    source: "chat",
    title: "Pesquisa: ligação cross-surface",
    summary:
      "Investiguei o gap real entre as superfícies do Claude. Conclusão: o que falta não é mais um cofre de notas, é continuidade de sessão — retomar um thread por intenção em qualquer superfície.",
    nextSteps: [
      "Modelar Sessão como unidade (resumo + próximos passos + decisões)",
      "Provar a retomada por linguagem natural no Code primeiro",
    ],
    decisions: ["Foco em sessões retomáveis, não em notas estáticas"],
    filesChanged: [],
    gotchas: ["Chat/Cowork não têm hooks/API de histórico — captura lá é manual"],
    status: "done",
    tags: ["pesquisa", "estrategia"],
    contextIds: ["chat-arch", "chat-posicionamento", "chat-import-feature"],
    createdAt: t("2026-05-28T09:40:00"),
    updatedAt: t("2026-05-28T10:05:00"),
  },
  {
    id: "2026-05-29-implementacao-fatia-1",
    projectId: PROJECT,
    source: "code",
    title: "Implementação da Fatia 1",
    summary:
      "Construí o backend MCP (storage + tools de memória e de sessão) e a UI navegadora. Typecheck limpo; driver local ativo, Supabase como alternativa por env.",
    nextSteps: [
      "Gravar o demo: fechar sessão / reabrir / 'continua aquela ideia X'",
      "Subir endpoint remoto (Supabase + Vercel) pra plugar o Cowork",
      "Avaliar busca semântica (Transformers.js) na Fase 3",
    ],
    decisions: [
      "Sessão com id slug humano e citável",
      "Captura via hook grava rascunho; Claude refina via salvar_sessao",
    ],
    filesChanged: ["src/tools/*", "src/storage/*", "ui/components/*"],
    gotchas: ["Em stdio, nunca logar no stdout (corrompe o protocolo MCP)"],
    status: "open",
    tags: ["implementacao", "fatia-1"],
    contextIds: [
      "code-impl-core",
      "code-state-typecheck",
      "code-task-rls",
      "code-decision-escopo",
    ],
    createdAt: t("2026-05-29T10:10:00"),
    updatedAt: t("2026-05-29T13:00:00"),
  },
];

async function main() {
  const file = resolveDataFile();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ entries, sessions }, null, 2), "utf8");
  console.log(
    `Seed gravado: ${entries.length} memórias + ${sessions.length} sessões em ${file}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
