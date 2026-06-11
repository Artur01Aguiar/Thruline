// Roda o Guardião e imprime a auditoria como JSON puro no stdout (pro /api/guardian
// da UI consumir). Logs vão pro stderr. Uso interno. Precisa de `npm run build`.

try { process.loadEnvFile?.(); } catch { /* sem .env: usa defaults */ }

const { getAllEntries, listSessions } = await import("../dist/storage/index.js");
const { auditCofre } = await import("../dist/guardian.js");
const { PROJECT_ID } = await import("../dist/config.js");

const [entries, sessions] = await Promise.all([
  getAllEntries(PROJECT_ID),
  listSessions({ projectId: PROJECT_ID, limit: 200 }),
]);

const audit = await auditCofre(sessions, entries);
process.stdout.write(JSON.stringify(audit));
