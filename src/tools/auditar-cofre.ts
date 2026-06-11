// Tool MCP "auditar_cofre" — o Guardião.
// Varre o cofre inteiro e devolve TENSÕES, fios soltos e conexões não-óbvias
// ENTRE as superfícies (Chat/Cowork/Code) + o estado da mente do projeto.
// É a inteligência cross-surface que nenhum cofre de memória passivo tem.

import { PROJECT_ID } from "../config.js";
import { getAllEntries, listSessions } from "../storage/index.js";
import { auditCofre, formatAudit } from "../guardian.js";

export const auditarCofre = {
  name: "auditar_cofre",
  title: "Auditoria do Guardião",
  description:
    "O Guardião varre o cofre e revela TENSÕES (decisões que se contradizem entre superfícies), FIOS SOLTOS (algo começado numa superfície e abandonado) e CONEXÕES não-óbvias — além do estado da mente do projeto. Use quando o usuário pedir um panorama do projeto, quiser checar se algo contradiz uma decisão tomada em outra superfície, ou estiver prestes a mudar de rumo.",
  inputSchema: {},
  handler: async () => {
    const [entries, sessions] = await Promise.all([
      getAllEntries(PROJECT_ID),
      listSessions({ projectId: PROJECT_ID, limit: 200 }),
    ]);
    const audit = await auditCofre(sessions, entries);
    return { content: [{ type: "text" as const, text: formatAudit(audit) }] };
  },
};
