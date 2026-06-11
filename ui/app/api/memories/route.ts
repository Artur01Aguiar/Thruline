import { NextResponse } from "next/server";
import { appendEntries } from "@/lib/cofre";
import type { ContextKind, SourceSurface } from "@/lib/shared";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      title?: string;
      value?: string;
      kind?: ContextKind;
      source?: SourceSurface;
    };

    if (!body.value?.trim()) {
      return NextResponse.json(
        { error: "Conteúdo vazio." },
        { status: 400 },
      );
    }

    const created = await appendEntries(
      [
        {
          title: body.title?.trim() || undefined,
          value: body.value,
          kind: body.kind ?? "note",
        },
      ],
      { capture: "manual", source: body.source ?? "code", session: "ui · manual" },
    );

    return NextResponse.json({ created: created[0] });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao salvar." },
      { status: 500 },
    );
  }
}
