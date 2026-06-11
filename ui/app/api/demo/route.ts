import { NextResponse } from "next/server";
import { clearAll } from "@/lib/cofre";

export const runtime = "nodejs";

// DELETE /api/demo — limpa TODO o cofre do projeto (botão "Limpar exemplos").
export async function DELETE() {
  try {
    await clearAll();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao limpar." },
      { status: 500 },
    );
  }
}
