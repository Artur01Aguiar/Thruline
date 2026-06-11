"use client";

import { useEffect, useState } from "react";
import Modal from "../Modal";

interface Tension {
  a: string;
  b: string;
  surfaces: string;
  why: string;
}
interface Audit {
  available: boolean;
  state: string;
  tensions: Tension[];
  looseThreads: string[];
  insights: string[];
  bySurface: Record<string, number>;
}

export default function GuardianModal({ onClose }: { onClose: () => void }) {
  const [audit, setAudit] = useState<Audit | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch("/api/guardian", { cache: "no-store" });
        const j = await r.json();
        if (!alive) return;
        if (!r.ok || j.error) setError(j.error || `erro ${r.status}`);
        else setAudit(j as Audit);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "falha de rede");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const empty =
    audit && audit.tensions.length === 0 && audit.looseThreads.length === 0 && audit.insights.length === 0;

  return (
    <Modal
      wide
      title="🛡️ Guardião do cofre"
      subtitle="A inteligência cross-surface: tensões, fios soltos e conexões que ligam Chat, Cowork e Code — o que um cofre passivo nunca te diz."
      onClose={onClose}
    >
      {!audit && !error && (
        <div className="gd-loading">
          <span className="gd-spin" />
          O Guardião está lendo o cérebro inteiro e raciocinando entre as superfícies… leva alguns segundos.
        </div>
      )}

      {error && (
        <div className="gd-error">
          <strong>Não rolou:</strong> {error}
          <span>Precisa do `claude` no PATH (ou `ANTHROPIC_API_KEY`) e de `npm run build` na raiz do projeto.</span>
        </div>
      )}

      {audit && (
        <div className="gd">
          <section className="gd-state">
            <div className="gd-h">Estado da mente do projeto</div>
            <p>{audit.state}</p>
          </section>

          {audit.tensions.length > 0 && (
            <section>
              <div className="gd-h gd-warn">⚠️ Tensões cross-surface</div>
              {audit.tensions.map((t, i) => (
                <div className="gd-tension" key={i}>
                  <div className="gd-vs">
                    <span>{t.a}</span>
                    <em>✕</em>
                    <span>{t.b}</span>
                  </div>
                  {t.surfaces && <div className="gd-surfaces">{t.surfaces}</div>}
                  <p>{t.why}</p>
                </div>
              ))}
            </section>
          )}

          {audit.looseThreads.length > 0 && (
            <section>
              <div className="gd-h">🧵 Fios soltos</div>
              <ul className="gd-list">
                {audit.looseThreads.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </section>
          )}

          {audit.insights.length > 0 && (
            <section>
              <div className="gd-h">💡 Conexões não-óbvias</div>
              <ul className="gd-list">
                {audit.insights.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </section>
          )}

          {empty && audit.available && (
            <div className="gd-foot">Nenhuma tensão ou fio solto — o cérebro está coerente entre as superfícies.</div>
          )}
          {!audit.available && (
            <div className="gd-foot">Modo factual (sem o juízo de IA). Tenha o `claude` no PATH pra ligar o Guardião.</div>
          )}
        </div>
      )}
    </Modal>
  );
}
