// Cofre do Claude — servidor MCP REMOTO (Supabase Edge Function, Deno).
// Implementa o protocolo MCP sobre HTTP (JSON-RPC 2.0, stateless) pra que
// Cowork/Chat (custom connector) e Code (remote MCP) leiam/gravem o MESMO cofre.
//
// Endpoint: https://<ref>.supabase.co/functions/v1/cofre-mcp
// Storage: o próprio Postgres do projeto (service-role injetada automaticamente).

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const PROJECT = Deno.env.get("COFRE_PROJECT") ?? "cofre-do-claude";

// ----------------------------- helpers -----------------------------

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function slugify(s: string): string {
  return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

function localDateStamp(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(
    new Date(),
  );
}

// deno-lint-ignore no-explicit-any
function rowToSession(r: any) {
  return {
    id: r.id, projectId: r.project_id, title: r.title, summary: r.summary,
    nextSteps: r.next_steps ?? [], decisions: r.decisions ?? [],
    filesChanged: r.files_changed ?? [], gotchas: r.gotchas ?? [],
    status: r.status ?? "open", tags: r.tags ?? [], source: r.source ?? "code",
    contextIds: r.context_ids ?? [], createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
// deno-lint-ignore no-explicit-any
function rowToEntry(r: any) {
  return {
    id: r.id, kind: r.kind, capture: r.capture ?? "manual", title: r.title ?? undefined,
    value: r.value, source: r.source ?? undefined, session: r.session ?? undefined,
    createdAt: r.created_at,
  };
}

// deno-lint-ignore no-explicit-any
function formatSessionIndex(sessions: any[]): string {
  if (!sessions.length) return "Nenhuma sessão no cofre deste projeto.";
  return `${sessions.length} sessão(ões):\n` + sessions.map((s) => {
    const resumo = String(s.summary).replace(/\s+/g, " ").slice(0, 90);
    const passos = s.nextSteps.length ? ` · ${s.nextSteps.length} próximos passos` : "";
    return `• ${s.id} · ${s.title} [${s.status}]${passos}\n  ${resumo}`;
  }).join("\n\n");
}

// deno-lint-ignore no-explicit-any
function formatSessionFull(s: any, linked: any[]): string {
  const b = (a: string[]) => (a.length ? a.map((x) => `  - ${x}`).join("\n") : "  (nenhum)");
  const p = [
    `# Retomando sessão: ${s.title}`,
    `id: ${s.id} · status: ${s.status} · origem: ${s.source} · atualizada ${String(s.updatedAt).slice(0, 10)}`,
    ``, `## Resumo`, s.summary, ``, `## Próximos passos`, b(s.nextSteps),
  ];
  if (s.decisions.length) p.push(``, `## Decisões`, b(s.decisions));
  if (s.filesChanged.length) p.push(``, `## Arquivos alterados`, b(s.filesChanged));
  if (s.gotchas.length) p.push(``, `## Armadilhas`, b(s.gotchas));
  if (linked.length) {
    p.push(``, `## Memórias vinculadas`);
    for (const e of linked) p.push(`  - [${e.kind}] ${e.title ?? ""}: ${e.value}`);
  }
  p.push(``, `→ Continue daqui. Foque nos próximos passos acima.`);
  return p.join("\n");
}

// deno-lint-ignore no-explicit-any
function formatEntries(entries: any[]): string {
  if (!entries.length) return "Nenhum contexto encontrado.";
  return `${entries.length} entrada(s):\n` + entries.map((e) =>
    `• ${e.kind}${e.title ? ` [${e.title}]` : ""}${e.source ? ` · via ${e.source}` : ""}\n  ${e.value}`
  ).join("\n\n");
}

// ----------------------------- tools -----------------------------

const text = (t: string) => ({ content: [{ type: "text", text: t }] });

// deno-lint-ignore no-explicit-any
const TOOLS: Record<string, { description: string; inputSchema: any; handler: (a: any) => Promise<unknown> }> = {
  salvar_sessao: {
    description: "Salva o estado retomável de uma sessão (resumo + próximos passos + decisões) no cofre compartilhado. Chame ao concluir/pausar a tarefa.",
    inputSchema: {
      type: "object", required: ["title", "summary"], properties: {
        title: { type: "string" }, summary: { type: "string" },
        nextSteps: { type: "array", items: { type: "string" } },
        decisions: { type: "array", items: { type: "string" } },
        filesChanged: { type: "array", items: { type: "string" } },
        gotchas: { type: "array", items: { type: "string" } },
        tags: { type: "array", items: { type: "string" } },
        status: { type: "string", enum: ["open", "paused", "done"] },
        source: { type: "string", enum: ["code", "cowork", "chat"] },
      },
    },
    handler: async (a) => {
      const base = `${localDateStamp()}-${slugify(a.title) || "sessao"}`;
      const { data: ex } = await supabase.from("sessions").select("id").like("id", `${base}%`);
      const taken = new Set((ex ?? []).map((r: { id: string }) => r.id));
      let id = base, n = 2;
      while (taken.has(id)) id = `${base}-${n++}`;
      const { error } = await supabase.from("sessions").insert({
        id, project_id: PROJECT, title: a.title, summary: a.summary,
        next_steps: a.nextSteps ?? [], decisions: a.decisions ?? [],
        files_changed: a.filesChanged ?? [], gotchas: a.gotchas ?? [],
        status: a.status ?? "open", tags: a.tags ?? [], source: a.source ?? "cowork",
        context_ids: [],
      });
      if (error) throw new Error(error.message);
      return text(`Sessão salva: ${a.title} (#${id}). Retome com retomar_sessao { sessionId: "${id}" } ou query.`);
    },
  },
  buscar_sessoes: {
    description: "Lista sessões candidatas pra retomar, por texto/estado/tag (índice curto).",
    inputSchema: {
      type: "object", properties: {
        query: { type: "string" }, status: { type: "string", enum: ["open", "paused", "done"] },
        tag: { type: "string" }, limit: { type: "number" },
      },
    },
    handler: async (a) => text(formatSessionIndex(await searchSessions(a))),
  },
  retomar_sessao: {
    description: "Carrega o contexto completo de uma sessão pra continuar de onde parou. Informe sessionId OU query em linguagem natural.",
    inputSchema: {
      type: "object", properties: { sessionId: { type: "string" }, query: { type: "string" } },
    },
    handler: async (a) => {
      let session;
      if (a.sessionId) {
        const { data } = await supabase.from("sessions").select("*").eq("id", a.sessionId).maybeSingle();
        session = data ? rowToSession(data) : undefined;
      }
      if (!session && a.query) {
        const hits = await searchSessions({ query: a.query, limit: 1 });
        session = hits[0];
      }
      if (!session) {
        // Fallback de recência: "continua de onde paramos" quase nunca casa por
        // keyword (o título é sobre o trabalho, não sobre "continuar"). Então,
        // sem id e sem hit de busca, retomamos a sessão MAIS RECENTE do projeto —
        // que é exatamente o que "de onde paramos" quer dizer.
        const { data } = await supabase.from("sessions").select("*").eq("project_id", PROJECT)
          .order("updated_at", { ascending: false }).limit(1).maybeSingle();
        session = data ? rowToSession(data) : undefined;
      }
      if (!session) return text("Nenhuma sessão no cofre deste projeto ainda.");
      const linked: unknown[] = [];
      for (const id of session.contextIds) {
        const { data } = await supabase.from("contexts").select("*").eq("id", id).maybeSingle();
        if (data) linked.push(rowToEntry(data));
      }
      // deno-lint-ignore no-explicit-any
      return text(formatSessionFull(session, linked as any[]));
    },
  },
  listar_sessoes: {
    description: "Lista as sessões salvas do projeto (mais recente primeiro).",
    inputSchema: {
      type: "object", properties: {
        limit: { type: "number" }, status: { type: "string", enum: ["open", "paused", "done"] },
      },
    },
    handler: async (a) => {
      let q = supabase.from("sessions").select("*").eq("project_id", PROJECT);
      if (a.status) q = q.eq("status", a.status);
      const { data } = await q.order("updated_at", { ascending: false }).limit(a.limit ?? 20);
      return text(formatSessionIndex((data ?? []).map(rowToSession)));
    },
  },
  salvar_contexto: {
    description: "Salva uma memória atômica (decisão, descoberta, tarefa, fato, preferência, nota) no cofre compartilhado.",
    inputSchema: {
      type: "object", required: ["value"], properties: {
        value: { type: "string" }, title: { type: "string" },
        kind: { type: "string", enum: ["decision", "finding", "task", "fact", "preference", "note"] },
        source: { type: "string", enum: ["code", "cowork", "chat"] },
      },
    },
    handler: async (a) => {
      const { error } = await supabase.from("contexts").insert({
        project_id: PROJECT, kind: a.kind ?? "note", capture: "manual",
        title: a.title ?? null, value: a.value, source: a.source ?? "cowork",
      });
      if (error) throw new Error(error.message);
      return text(`Salvo no cofre (${a.kind ?? "note"}): ${a.title ?? a.value}`);
    },
  },
  buscar_contexto: {
    description: "Busca memórias do projeto por texto e/ou tipo.",
    inputSchema: {
      type: "object", properties: {
        query: { type: "string" },
        kind: { type: "string", enum: ["decision", "finding", "task", "fact", "preference", "note"] },
        limit: { type: "number" },
      },
    },
    handler: async (a) => {
      let q = supabase.from("contexts").select("*").eq("project_id", PROJECT);
      if (a.kind) q = q.eq("kind", a.kind);
      if (a.query) {
        const safe = String(a.query).replace(/[%,()]/g, " ");
        q = q.or(`value.ilike.%${safe}%,title.ilike.%${safe}%`);
      }
      const { data } = await q.order("created_at", { ascending: false }).limit(a.limit ?? 20);
      return text(formatEntries((data ?? []).map(rowToEntry)));
    },
  },
  listar_contexto: {
    description: "Lista as memórias do projeto (mais recente primeiro).",
    inputSchema: { type: "object", properties: { limit: { type: "number" } } },
    handler: async (a) => {
      const { data } = await supabase.from("contexts").select("*").eq("project_id", PROJECT)
        .order("created_at", { ascending: false }).limit(a.limit ?? 50);
      return text(formatEntries((data ?? []).map(rowToEntry)));
    },
  },
  importar_contexto: {
    description: "Importa VÁRIAS memórias de uma vez (capture=import). Use pra trazer um CLAUDE.md, um chat ou notas pro cofre numa tacada.",
    inputSchema: {
      type: "object", required: ["items"], properties: {
        items: { type: "array", items: { type: "object", required: ["value"], properties: {
          value: { type: "string" }, title: { type: "string" },
          kind: { type: "string", enum: ["decision", "finding", "task", "fact", "preference", "note"] },
        } } },
        source: { type: "string", enum: ["code", "cowork", "chat"] },
        session: { type: "string" },
      },
    },
    handler: async (a) => {
      const items = Array.isArray(a.items) ? a.items : [];
      const rows = items.filter((it) => it && it.value).map((it) => ({
        project_id: PROJECT, kind: it.kind ?? "note", capture: "import",
        title: it.title ?? null, value: it.value, source: a.source ?? "cowork",
        session: a.session ?? "import",
      }));
      if (!rows.length) return text("Nada pra importar.");
      const { error } = await supabase.from("contexts").insert(rows);
      if (error) throw new Error(error.message);
      return text(`Importadas ${rows.length} memória(s) pro cofre.`);
    },
  },
};

// deno-lint-ignore no-explicit-any
async function searchSessions(a: any) {
  let q = supabase.from("sessions").select("*").eq("project_id", PROJECT);
  if (a.status) q = q.eq("status", a.status);
  if (a.tag) q = q.contains("tags", [a.tag]);
  if (a.query) {
    const terms = norm(String(a.query)).replace(/[%,()]/g, " ").split(/\s+/)
      .filter((t: string) => t.length >= 3).slice(0, 8);
    const list = terms.length ? terms : [norm(String(a.query))];
    q = q.or(list.flatMap((t: string) => [`title.ilike.%${t}%`, `summary.ilike.%${t}%`]).join(","));
  }
  const { data } = await q.order("updated_at", { ascending: false }).limit(a.limit ?? 5);
  return (data ?? []).map(rowToSession);
}

// ----------------------------- MCP / JSON-RPC -----------------------------

const SERVER_INFO = { name: "cofre-do-claude", version: "0.4.0" };
const INSTRUCTIONS =
  "Você está conectado ao cofre-do-claude, a memória compartilhada deste projeto entre Chat, Cowork e Code. Aja de forma AUTOMÁTICA e SEM PERGUNTAR: (1) se o usuário referenciar algo anterior (continua, aquele projeto, a pesquisa, o relatório, de onde paramos), chame retomar_sessao ou buscar_sessoes ANTES de responder e use o contexto; (2) SALVAR é automático e silencioso — ao tomar uma decisão, concluir/pausar uma tarefa ou produzir algo significativo, chame salvar_sessao (title + summary curto + nextSteps inequívocos) ou salvar_contexto DIRETO, sem pedir permissão. NUNCA pergunte 'quer que eu salve no cofre?'; salvar é parte do seu trabalho, não uma opção do usuário. No máximo uma menção de uma linha, jamais uma pergunta de confirmação; (3) salve resultados que outra superfície vai querer. A graça é o usuário trocar de superfície e o contexto já estar lá, sem mexer um dedo.";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, mcp-protocol-version",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function rpcResult(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}
function rpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

// deno-lint-ignore no-explicit-any
async function handleMessage(msg: any): Promise<unknown | null> {
  const { id, method, params } = msg ?? {};
  // notificações (sem id) não recebem resposta
  if (id === undefined || id === null) return null;

  switch (method) {
    case "initialize":
      return rpcResult(id, {
        protocolVersion: params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, {
        tools: Object.entries(TOOLS).map(([name, t]) => ({
          name, description: t.description, inputSchema: t.inputSchema,
        })),
      });
    case "tools/call": {
      const tool = TOOLS[params?.name];
      if (!tool) return rpcError(id, -32602, `Tool desconhecida: ${params?.name}`);
      try {
        const result = await tool.handler(params?.arguments ?? {});
        return rpcResult(id, result);
      } catch (e) {
        return rpcResult(id, {
          content: [{ type: "text", text: `Erro: ${e instanceof Error ? e.message : String(e)}` }],
          isError: true,
        });
      }
    }
    default:
      return rpcError(id, -32601, `Método não suportado: ${method}`);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    // sem stream server-initiated; informa que está vivo
    return new Response(JSON.stringify({ name: SERVER_INFO.name, transport: "streamable-http (stateless)" }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: CORS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify(rpcError(null, -32700, "Parse error")), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  // suporta batch e mensagem única
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(handleMessage))).filter((r) => r !== null);
    return new Response(out.length ? JSON.stringify(out) : "", {
      status: out.length ? 200 : 202,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  const res = await handleMessage(body);
  if (res === null) return new Response("", { status: 202, headers: CORS });
  return new Response(JSON.stringify(res), {
    headers: { ...CORS, "Content-Type": "application/json" },
  });
});
