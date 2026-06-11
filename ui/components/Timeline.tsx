"use client";

import { type ContextEntry, SURFACES, KINDS, CAPTURE } from "@/lib/shared";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function dayLabel(iso: string) {
  const d = Number(iso.slice(8, 10));
  const m = Number(iso.slice(5, 7)) - 1;
  return `${d} ${MES[m] ?? ""}`;
}

export default function Timeline({
  entries,
  byId,
  onSelect,
}: {
  entries: ContextEntry[];
  byId: Record<string, ContextEntry>;
  onSelect: (id: string) => void;
}) {
  // mais recente primeiro
  const sorted = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const groups: { day: string; items: ContextEntry[] }[] = [];
  for (const e of sorted) {
    const day = dayLabel(e.createdAt);
    const g = groups.find((x) => x.day === day);
    if (g) g.items.push(e);
    else groups.push({ day, items: [e] });
  }

  return (
    <div className="timeline">
      {groups.map((g) => (
        <div key={g.day}>
          <div className="tl-day">{g.day}</div>
          {g.items.map((e) => {
            const meta = SURFACES[e.source ?? "code"];
            const refT = (e.refs ?? []).map((r) => byId[r]).filter(Boolean) as ContextEntry[];
            return (
              <div className="tl-item" key={e.id} onClick={() => onSelect(e.id)}>
                <div className="tl-when">
                  {e.createdAt.slice(11, 16)}
                  <span className="surf">
                    <span className="dot" style={{ background: meta.color }} />
                    {meta.label}
                  </span>
                </div>
                <div className="tl-main">
                  <div className="row">
                    <span className="kind-tag">
                      <span className="kd" style={{ background: KINDS[e.kind].color }} />
                      {KINDS[e.kind].label}
                    </span>
                    <span className="cap-tag">{CAPTURE[e.capture].label}</span>
                  </div>
                  <div className="title">{e.title ?? e.value}</div>
                  <div className="excerpt">{e.value}</div>
                  {refT.length > 0 && (
                    <div className="reflink">↳ continua de “{refT[0].title ?? "outra"}”{refT.length > 1 ? ` +${refT.length - 1}` : ""}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
