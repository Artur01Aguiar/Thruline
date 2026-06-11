"use client";

// O CÉREBRO VIVO — a prova VISÍVEL do cross-surface.
// Um orbe flutuante que respira; cada vez que QUALQUER superfície (Code, Cowork,
// Chat) grava no cofre, uma sinapse dispara da superfície de origem pro núcleo,
// um toast premium anuncia, e o resto do dashboard atualiza ao vivo (router.refresh).
// Heartbeat por polling em /api/pulse (funciona em qualquer storage, sem config).

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SURFACES, relativeTime, type SourceSurface } from "@/lib/shared";

interface PulseEvent {
  id: string;
  kind: "session" | "memory";
  title: string;
  surface: SourceSurface;
  status?: string;
  memKind?: string;
  at: string;
}

interface Flash {
  key: string;
  surface: SourceSurface;
}

const POLL_MS = 2200;
const ORDER: SourceSurface[] = ["chat", "cowork", "code"];

// custom property CSS (--c) tipada via cast — @types/react aqui não aceita "--x" direto
const cv = (color: string): React.CSSProperties => ({ "--c": color }) as React.CSSProperties;

export default function LiveBrain() {
  const router = useRouter();
  const [events, setEvents] = useState<PulseEvent[]>([]);
  const [flashes, setFlashes] = useState<Flash[]>([]);
  const [toast, setToast] = useState<PulseEvent | null>(null);
  const [pulse, setPulse] = useState(0);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const seen = useRef<Set<string>>(new Set());
  const ready = useRef(false);

  // mantém o "há quanto tempo" vivo
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;

    const fire = (surface: SourceSurface) => {
      const key = `${surface}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setFlashes((f) => [...f, { key, surface }]);
      window.setTimeout(() => {
        setFlashes((f) => f.filter((x) => x.key !== key));
      }, 980);
    };

    const tick = async () => {
      try {
        const r = await fetch("/api/pulse", { cache: "no-store" });
        if (!r.ok || !alive) return;
        const data = (await r.json()) as { events?: PulseEvent[] };
        const incoming = Array.isArray(data.events) ? data.events : [];
        if (!alive) return;

        if (!ready.current) {
          // primeira leitura: popula o feed SEM animar a história inteira
          incoming.forEach((e) => seen.current.add(e.id));
          setEvents(incoming);
          ready.current = true;
          return;
        }

        const fresh = incoming.filter((e) => !seen.current.has(e.id));
        if (fresh.length === 0) return;

        fresh.forEach((e) => seen.current.add(e.id));
        setEvents(incoming);
        setPulse((p) => p + 1);

        // anima as mais novas (escalonado), do mais antigo->novo pra terminar no topo
        const newest = fresh.slice(0, 4).reverse();
        newest.forEach((e, i) => {
          window.setTimeout(() => alive && fire(e.surface), i * 240);
        });
        setToast(fresh[0]);
        window.setTimeout(() => alive && setToast(null), 4400);

        // o cérebro mudou → o dashboard inteiro acompanha ao vivo
        router.refresh();
      } catch {
        /* offline/sem rede: o orbe só não pulsa; nada quebra */
      }
    };

    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [router]);

  // último instante de atividade por superfície (events vem do mais novo p/ o mais velho)
  const lastBySurface = useMemo(() => {
    const m: Partial<Record<SourceSurface, string>> = {};
    for (const e of events) if (!m[e.surface]) m[e.surface] = e.at;
    return m;
  }, [events]);

  const totals = useMemo(() => {
    const cross = new Set(events.map((e) => e.surface)).size;
    return { count: events.length, cross };
  }, [events]);

  return (
    <div className={`lb ${open ? "lb-open" : ""}`} data-pulse={pulse}>
      {toast && !open && (
        <button
          className="lb-toast"
          style={cv(SURFACES[toast.surface].color)}
          onClick={() => setOpen(true)}
        >
          <span className="lb-toast-glyph">{SURFACES[toast.surface].glyph}</span>
          <span className="lb-toast-body">
            <span className="lb-toast-head">
              {SURFACES[toast.surface].label} ·{" "}
              {toast.kind === "session" ? "salvou sessão" : "lembrou"}
            </span>
            <span className="lb-toast-title">{toast.title}</span>
          </span>
        </button>
      )}

      {open && (
        <div className="lb-panel" role="dialog" aria-label="Cérebro vivo">
          <header className="lb-ph">
            <span className="lb-ph-title">
              <span className="lb-livedot" /> Consciência do cofre
            </span>
            <button className="lb-x" onClick={() => setOpen(false)} aria-label="Fechar">
              ✕
            </button>
          </header>

          <div className="lb-presence">
            {ORDER.map((s) => {
              const last = lastBySurface[s];
              return (
                <div
                  key={s}
                  className={`lb-surface ${last ? "on" : ""}`}
                  style={cv(SURFACES[s].color)}
                >
                  <span className="lb-surface-glyph">{SURFACES[s].glyph}</span>
                  <span className="lb-surface-name">{SURFACES[s].label}</span>
                  <span className="lb-surface-when">
                    {last ? relativeTime(last, now) : "—"}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="lb-feed">
            {events.length === 0 ? (
              <p className="lb-empty">Silêncio. Grave algo em qualquer superfície e veja o cérebro acender.</p>
            ) : (
              events.slice(0, 14).map((e, i) => (
                <div className={`lb-row ${i === 0 ? "fresh" : ""}`} key={e.id}>
                  <span
                    className="lb-row-glyph"
                    style={cv(SURFACES[e.surface].color)}
                  >
                    {SURFACES[e.surface].glyph}
                  </span>
                  <span className="lb-row-main">
                    <span className="lb-row-title">{e.title}</span>
                    <span className="lb-row-meta">
                      {SURFACES[e.surface].label} ·{" "}
                      {e.kind === "session" ? `sessão${e.status ? ` (${e.status})` : ""}` : e.memKind ?? "memória"}
                    </span>
                  </span>
                  <span className="lb-row-when">{relativeTime(e.at, now)}</span>
                </div>
              ))
            )}
          </div>

          <footer className="lb-foot">
            cada sinapse = uma superfície gravando no mesmo cérebro · {totals.cross}/3 ativas
          </footer>
        </div>
      )}

      <button
        className="lb-orb"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Fechar cérebro vivo" : "Abrir cérebro vivo"}
        title="Cérebro vivo — cross-surface ao vivo"
      >
        <span className="lb-core">
          <span className="lb-ripple" key={pulse} />
        </span>
        {ORDER.map((s) => (
          <span
            key={s}
            className={`lb-sat sat-${s}`}
            style={cv(SURFACES[s].color)}
          />
        ))}
        {flashes.map((f) => (
          <span
            key={f.key}
            className={`lb-synapse syn-${f.surface}`}
            style={cv(SURFACES[f.surface].color)}
          />
        ))}
        <span className="lb-live">AO VIVO</span>
      </button>
    </div>
  );
}
