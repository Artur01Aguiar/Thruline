import { NextResponse } from "next/server";
import { readSessions, readEntries } from "@/lib/cofre";

// Heartbeat do Cérebro Vivo: devolve a atividade recente de TODAS as superfícies
// (sessões + memórias) num stream único, mais novo primeiro. O client faz poll
// disto e, quando aparece algo que ele ainda não viu, dispara a sinapse.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface PulseEvent {
  id: string;
  kind: "session" | "memory";
  title: string;
  surface: "code" | "cowork" | "chat";
  status?: string;
  memKind?: string;
  at: string;
}

export async function GET() {
  const [sessions, entries] = await Promise.all([readSessions(), readEntries()]);

  const events: PulseEvent[] = [
    ...sessions.map((s) => ({
      id: `s:${s.id}`,
      kind: "session" as const,
      title: s.title,
      surface: (s.source ?? "code") as PulseEvent["surface"],
      status: s.status,
      at: s.updatedAt ?? s.createdAt,
    })),
    ...entries.map((e) => ({
      id: `m:${e.id}`,
      kind: "memory" as const,
      title: e.title?.trim() || e.value.slice(0, 64),
      surface: (e.source ?? "code") as PulseEvent["surface"],
      memKind: e.kind,
      at: e.createdAt,
    })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, 40);

  return NextResponse.json({ events });
}
