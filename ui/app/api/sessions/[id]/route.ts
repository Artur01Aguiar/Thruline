import { NextResponse } from "next/server";
import { getSession, updateSession, deleteSession, type SessionPatch } from "@/lib/cofre";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getSession(id);
  if (!session) return NextResponse.json({ error: "Não encontrada." }, { status: 404 });
  return NextResponse.json({ session });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const patch = (await req.json()) as SessionPatch;
    const updated = await updateSession(id, patch);
    if (!updated) return NextResponse.json({ error: "Não encontrada." }, { status: 404 });
    return NextResponse.json({ updated });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao atualizar." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ok = await deleteSession(id);
  if (!ok) return NextResponse.json({ error: "Não encontrada." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
