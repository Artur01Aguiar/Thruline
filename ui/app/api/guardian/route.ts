import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import path from "node:path";

// Roda o Guardião (motor de auditoria no pacote raiz) e devolve o JSON.
// A UI (ui/) é um pacote separado sem o SDK da Anthropic, então em vez de
// importar o motor, a gente executa o script da raiz num processo node —
// ele usa o `claude` da assinatura (grátis) e o dist/ já buildado.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET() {
  const root = path.resolve(process.cwd(), ".."); // ui/ → raiz do projeto
  const script = path.join(root, "scripts", "audit-json.mjs");

  return new Promise<Response>((resolve) => {
    let child;
    try {
      child = spawn(process.execPath, [script], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      resolve(NextResponse.json({ error: e instanceof Error ? e.message : "spawn falhou" }, { status: 500 }));
      return;
    }

    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* */ }
      resolve(NextResponse.json({ error: "timeout (o Guardião demorou demais)" }, { status: 504 }));
    }, 150_000);

    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve(NextResponse.json({ error: e.message }, { status: 500 }));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 || !out.trim()) {
        resolve(NextResponse.json({ error: err.slice(0, 300) || `saiu com código ${code}` }, { status: 500 }));
        return;
      }
      try {
        resolve(NextResponse.json(JSON.parse(out)));
      } catch {
        resolve(NextResponse.json({ error: "resposta não-JSON", raw: out.slice(0, 200) }, { status: 500 }));
      }
    });
  });
}
