import { readEntries, readSessions } from "@/lib/cofre";
import Workspace from "@/components/Workspace";

export const dynamic = "force-dynamic"; // sempre lê o estado atual do cofre

export default async function Home() {
  const [entries, sessions] = await Promise.all([readEntries(), readSessions()]);
  return <Workspace entries={entries} sessions={sessions} />;
}
