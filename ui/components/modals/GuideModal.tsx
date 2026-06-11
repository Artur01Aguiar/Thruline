"use client";

import Modal from "../Modal";
import { CAPTURE, KINDS, SURFACES, ALL_KINDS } from "@/lib/shared";

export default function GuideModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      wide
      title="O que é uma memória, afinal?"
      subtitle="Uma memória é um pedaço de contexto durável que vale lembrar ENTRE as superfícies do Claude. Toda memória responde 3 perguntas:"
      onClose={onClose}
    >
      <div className="guide-axes">
        <div className="axis">
          <div className="axis-h">1 · Como entrou</div>
          <div className="axis-items">
            {Object.entries(CAPTURE).map(([k, v]) => (
              <div className="axis-item" key={k}>
                <span className="g">{v.glyph}</span>
                <div>
                  <strong>{v.label}</strong>
                  <span>{v.hint}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="axis">
          <div className="axis-h">2 · O que é</div>
          <div className="axis-items">
            {ALL_KINDS.map((k) => (
              <div className="axis-item" key={k}>
                <span className="swatch" style={{ background: KINDS[k].color }} />
                <div>
                  <strong>{KINDS[k].label}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="axis">
          <div className="axis-h">3 · De onde / pra onde</div>
          <div className="axis-items">
            {Object.entries(SURFACES).map(([k, v]) => (
              <div className="axis-item" key={k}>
                <span className="g" style={{ color: v.color }}>
                  {v.glyph}
                </span>
                <div>
                  <strong>{v.label}</strong>
                  <span>superfície de origem</span>
                </div>
              </div>
            ))}
            <div className="axis-item">
              <span className="g">↳</span>
              <div>
                <strong>conexões</strong>
                <span>puxa de / leva a outras memórias</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="guide-foot">
        Memória <em>dentro</em> do Code ou do Chat já é nativa. O cofre cuida do
        que falta: o <strong>cérebro compartilhado entre</strong> Chat, Cowork e
        Code.
      </div>
    </Modal>
  );
}
