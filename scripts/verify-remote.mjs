// Verificador do ENDPOINT REMOTO do cofre (a porta que Cowork/Chat usam).
// Prova, sem abrir o Cowork, que o loop cross-surface funciona ponta a ponta:
//   1. o endpoint está no ar (initialize → versão)
//   2. expõe as tools certas (tools/list)
//   3. LÊ o cofre compartilhado que o Code gravou (listar_sessoes)
//   4. retomar_sessao { query: "continua de onde paramos" } devolve a última
//      sessão — o teste da frase literal do demo (precisa do fallback de recência).
//
// 100% read-only: NÃO grava nada (não polui o cofre). Uso: node scripts/verify-remote.mjs

try { process.loadEnvFile?.(); } catch { /* sem .env: usa defaults abaixo */ }

const BASE = (process.env.SUPABASE_URL ?? "https://YOUR-PROJECT.supabase.co").replace(/\/$/, "");
const ENDPOINT = `${BASE}/functions/v1/cofre-mcp`;
const KEY = process.env.SUPABASE_KEY ?? "";

const headers = { "Content-Type": "application/json" };
if (KEY) { headers["apikey"] = KEY; headers["Authorization"] = `Bearer ${KEY}`; }

let idc = 0;
async function rpc(method, params) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: ++idc, method, params }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} — ${body.slice(0, 160)}`);
  let json;
  try { json = JSON.parse(body); } catch { throw new Error(`resposta não-JSON: ${body.slice(0, 160)}`); }
  if (json.error) throw new Error(`RPC ${json.error.code}: ${json.error.message}`);
  return json.result;
}
const callText = async (name, args = {}) => {
  const r = await rpc("tools/call", { name, arguments: args });
  return r?.content?.[0]?.text ?? "";
};

const C = { ok: "\x1b[32m✓\x1b[0m", no: "\x1b[31m✗\x1b[0m", dim: (s) => `\x1b[2m${s}\x1b[0m` };
let pass = 0, fail = 0;
const check = (cond, label, detail = "") => {
  console.log(`  ${cond ? C.ok : C.no} ${label}${detail ? C.dim(` — ${detail}`) : ""}`);
  cond ? pass++ : fail++;
  return cond;
};

async function main() {
  console.log(`\n  endpoint: ${ENDPOINT}`);
  console.log(`  auth: ${KEY ? "apikey+bearer (.env)" : "nenhuma (público)"}\n`);

  // 1. initialize
  let version = "?";
  try {
    const init = await rpc("initialize", { protocolVersion: "2025-06-18" });
    version = init?.serverInfo?.version ?? "?";
    check(true, "endpoint no ar (initialize respondeu)", `versão ${version}`);
    check(version === "0.3.0", "fallback de recência deployado (v0.3.0)",
      version === "0.3.0" ? "" : `está ${version} → falta redeploy do fix`);
  } catch (e) {
    check(false, "endpoint no ar", e.message);
    console.log("\n  → o endpoint não respondeu. Sem isso, nada do cross-surface roda. Faça o deploy primeiro.\n");
    process.exit(1);
  }

  // 2. tools/list
  try {
    const { tools } = await rpc("tools/list", {});
    const names = (tools ?? []).map((t) => t.name);
    check(names.includes("salvar_sessao") && names.includes("retomar_sessao"),
      "tools de sessão expostas", names.join(", "));
  } catch (e) { check(false, "tools/list", e.message); }

  // 3. listar_sessoes — prova que LÊ o cofre que o Code gravou
  let temSessao = false;
  try {
    const txt = await callText("listar_sessoes", { limit: 5 });
    temSessao = !/nenhuma sess/i.test(txt);
    check(temSessao, "lê o cofre compartilhado (sessões do Code visíveis no remoto)",
      txt.split("\n")[0]);
  } catch (e) { check(false, "listar_sessoes", e.message); }

  // 4. O TESTE DO DEMO: a frase literal "continua de onde paramos"
  try {
    const txt = await callText("retomar_sessao", { query: "continua de onde paramos" });
    const achou = /Retomando sessão/i.test(txt);
    check(achou, 'retomar_sessao { query: "continua de onde paramos" } devolve uma sessão',
      achou ? txt.split("\n")[0].replace(/^#\s*/, "") : "voltou vazio (precisa do fallback v0.3.0)");
  } catch (e) { check(false, "retomar_sessao (frase do demo)", e.message); }

  console.log(`\n  ${pass} passou · ${fail} falhou`);
  if (fail === 0) {
    console.log("  \x1b[32mLoop remoto OK.\x1b[0m O lado servidor do Teletransporte está provado — falta só plugar o Cowork.\n");
  } else {
    console.log("  \x1b[33mTem pendência acima.\x1b[0m Resolva e rode de novo (alvo: tudo verde 3x seguidas).\n");
  }
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error("\n  erro inesperado:", e.message, "\n"); process.exit(1); });
