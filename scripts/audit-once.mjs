// Roda o Guardião uma vez contra o cofre atual e imprime a auditoria.
// Serve como teste manual E como comando útil. Uso: node scripts/audit-once.mjs
// (precisa de `npm run build` antes — usa o dist/).

try { process.loadEnvFile?.(); } catch { /* sem .env: usa defaults */ }

// dynamic import DEPOIS do loadEnvFile (imports estáticos seriam hoisted antes)
const { getAllEntries, listSessions } = await import("../dist/storage/index.js");
const { auditCofre, formatAudit } = await import("../dist/guardian.js");
const { PROJECT_ID } = await import("../dist/config.js");

const [entries, sessions] = await Promise.all([
  getAllEntries(PROJECT_ID),
  listSessions({ projectId: PROJECT_ID, limit: 200 }),
]);

console.error(`\n[guardião] auditando ${sessions.length} sessões + ${entries.length} memórias…\n`);
const audit = await auditCofre(sessions, entries);
console.log(formatAudit(audit));
console.error(`\n[guardião] modo: ${audit.available ? "IA (juízo cross-surface)" : "factual (sem IA)"}\n`);
