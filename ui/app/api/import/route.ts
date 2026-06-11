import { NextResponse } from "next/server";
import { appendEntries } from "@/lib/cofre";
import { parseImport, type ImportFormat } from "@/lib/parse";
import type { SourceSurface } from "@/lib/shared";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      text?: string;
      format?: ImportFormat;
      source?: SourceSurface;
      session?: string;
    };

    const items = parseImport(body.text ?? "", body.format ?? "markdown");
    if (items.length === 0) {
      return NextResponse.json(
        { error: "Nada pra importar — texto vazio ou sem estrutura." },
        { status: 400 },
      );
    }

    const created = await appendEntries(items, {
      capture: "import",
      source: body.source ?? "code",
      session: body.session?.trim() || `import · ${body.format ?? "markdown"}`,
    });

    return NextResponse.json({ created });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao importar." },
      { status: 500 },
    );
  }
}
