import { NextResponse } from "next/server";
import { readSessions, appendSession, type NewSession } from "@/lib/cofre";

export const runtime = "nodejs";

export async function GET() {
  const sessions = await readSessions();
  return NextResponse.json({ sessions });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as NewSession;
    if (!body.title?.trim() || !body.summary?.trim()) {
      return NextResponse.json(
        { error: "Título e resumo são obrigatórios." },
        { status: 400 },
      );
    }
    const created = await appendSession(body);
    return NextResponse.json({ created });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao salvar sessão." },
      { status: 500 },
    );
  }
}
