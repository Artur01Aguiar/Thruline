import { NextResponse } from "next/server";
import { updateEntry, deleteEntry, type EntryPatch } from "@/lib/cofre";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const patch = (await req.json()) as EntryPatch;
    const updated = await updateEntry(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Memória não encontrada." }, { status: 404 });
    }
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
  try {
    const { id } = await params;
    const ok = await deleteEntry(id);
    if (!ok) {
      return NextResponse.json({ error: "Memória não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao excluir." },
      { status: 500 },
    );
  }
}
