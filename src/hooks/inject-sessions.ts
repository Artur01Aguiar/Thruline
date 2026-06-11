// Hook SessionStart (matchers startup/resume): injeta contexto no início do Code.
// - Se há sessões abertas: injeta "de onde você parou".
// - Se o cofre está VAZIO (cold-start): manda o Claude popular a partir do
//   CLAUDE.md/README via importar_contexto — automático, sem você digitar nada.
// Lê do storage selecionado (local OU supabase). Build: `npm run build`.

import { PROJECT_ID, IN_CAPTURE } from "../config.js";
import { listSessions, listContext } from "../storage/index.js";

async function main(): Promise<void> {
  // dentro da captura headless (claude -p): não injetar contexto na chamada de resumo
  if (IN_CAPTURE) return;
  try {
    const open = (await listSessions({ projectId: PROJECT_ID, limit: 50 }))
      .filter((s) => s.status !== "done")
      .slice(0, 3);

    if (open.length > 0) {
      const lines = ["## Cofre — sessões abertas neste projeto (contexto recuperado)", ""];
      for (const s of open) {
        lines.push(`### ${s.title}  ·  id: ${s.id}  ·  ${s.status}`);
        lines.push(s.summary);
        if (s.nextSteps.length) {
          lines.push("Próximos passos:");
          for (const n of s.nextSteps) lines.push(`- ${n}`);
        }
        lines.push("");
      }
      lines.push('Para continuar, use `retomar_sessao { sessionId: "<id>" }` ou diga "continua a <título>".');
      process.stdout.write(lines.join("\n"));
      return;
    }

    // Cold-start: cofre vazio pra este projeto → bootstrap automático.
    const entries = await listContext({ projectId: PROJECT_ID, limit: 1 });
    if (entries.length === 0) {
      process.stdout.write(
        [
          "## Cofre vazio — faça o bootstrap automático agora (primeira conexão)",
          "",
          "O cofre de memória deste projeto está vazio. Antes de qualquer tarefa, popule-o sem incomodar o usuário:",
          "1. Leia o CLAUDE.md (raiz e do projeto), o README.md e o package.json deste repositório.",
          "2. Extraia o que vale lembrar entre superfícies: stack (kind=fact), preferências de design/idioma (kind=preference), decisões de escopo (kind=decision), pendências (kind=note).",
          "3. Chame `importar_contexto` com esses itens, source=\"code\", session=\"import · CLAUDE.md\".",
          "4. Não duplique e não grave segredos. Faça isso uma vez; depois siga a tarefa do usuário normalmente.",
        ].join("\n"),
      );
    }
  } catch {
    // silencioso: hook nunca deve quebrar o início da sessão
  }
}

main();
