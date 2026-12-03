import React, { useEffect, useRef } from 'react';
import { FIGHTERS, type FighterId } from '../data/fighters';
import { BUSTS, mouthFrame } from '../data/busts';
import { isSpouse } from '../data/couples';
import { soundEngine } from '../engine/audio';
import type { HudSnapshot } from '../engine/GameEngine';

/**
 * Busto do lutador com a boca no ritmo da fala (volume do áudio) e piscadas de vez em quando.
 * Sem busto gerado, usa o retrato do lutador com um "balanço" leve enquanto fala.
 * Atualiza por requestAnimationFrame direto no DOM (sem re-render do React a cada quadro).
 */
export function Bust({
  id,
  mirror = false,
  className = '',
  talking = true,
}: {
  id: FighterId;
  mirror?: boolean;
  className?: string;
  /** false: nunca mexe a boca (ex.: quem está ouvindo) */
  talking?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const spec = BUSTS[id];
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let frame = -1;
    let nextBlink = performance.now() + 1200 + Math.random() * 2500;
    let blinkUntil = 0;
    const tick = () => {
      const now = performance.now();
      const level = talking ? soundEngine.mouthOpen(id) : 0;
      if (spec) {
        let f: number = mouthFrame(level);
        if (now > nextBlink) {
          blinkUntil = now + 130;
          nextBlink = now + 2200 + Math.random() * 3200;
        }
        if (now < blinkUntil && f === 0) f = 3;
        if (f !== frame) {
          frame = f;
          el.style.backgroundPosition = `${(f / 3) * 100}% 0%`;
        }
      } else {
        // retrato: queixo "batendo" de leve no ritmo da fala
        el.style.transform = `${mirror ? 'scaleX(-1) ' : ''}scaleY(${1 + level * 0.025}) translateY(${-level * 0.6}%)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id, spec, mirror, talking]);

  if (spec) {
    return (
      <div
        ref={ref}
        className={`ff-bust ${className}`}
        style={{
          backgroundImage: `url(${spec.url})`,
          transform: mirror !== (spec.faces === 'left') ? 'scaleX(-1)' : undefined,
        }}
        aria-hidden="true"
      />
    );
  }
  return (
    <div ref={ref} className={`ff-bust is-portrait ${className}`} style={{ transform: mirror ? 'scaleX(-1)' : undefined }} aria-hidden="true">
      <img src={FIGHTERS[id].portraitUrl} alt="" draggable={false} />
    </div>
  );
}

/**
 * Abertura de cinema: faixas pretas, os dois bustos (quem fala em destaque, com a boca mexendo),
 * legenda grande e um "VS" no começo. Casais ganham a faixa "briga de casal".
 * A câmera 3D do motor faz o close em quem fala por trás desta camada.
 */
export function CinematicIntro({ hud, onSkip }: { hud: HudSnapshot; onSkip: () => void }) {
  const line = hud.introLine;
  if (!line) return null;
  const p1 = hud.p1.id;
  const p2 = hud.p2.id;
  const speakerId = line.speaker === 'p1' ? p1 : p2;
  const accent = FIGHTERS[speakerId].accentHex;
  const couple = isSpouse(p1, p2);
  return (
    <div className={`ff-cine ${couple ? 'is-couple' : ''}`} style={{ ['--ff-accent' as string]: accent }}>
      <div className="ff-cine-bar is-top" />
      <div className="ff-cine-bar is-bottom" />
      <div className={`ff-cine-bust is-left ${line.speaker === 'p1' ? 'is-speaking' : 'is-listening'}`}>
        <Bust id={p1} talking={!line.announcer && line.speaker === 'p1'} />
        <div className="ff-cine-plate" style={{ ['--ff-plate' as string]: FIGHTERS[p1].accentHex }}>{FIGHTERS[p1].name}</div>
      </div>
      <div className={`ff-cine-bust is-right ${line.speaker === 'p2' ? 'is-speaking' : 'is-listening'}`}>
        <Bust id={p2} mirror talking={!line.announcer && line.speaker === 'p2'} />
        <div className="ff-cine-plate" style={{ ['--ff-plate' as string]: FIGHTERS[p2].accentHex }}>{FIGHTERS[p2].name}</div>
      </div>
      <div className="ff-cine-vs" aria-hidden="true">
        <span>VS</span>
        {couple && <em>♥ briga de casal ♥</em>}
      </div>
      <div className="ff-cine-sub" key={`${line.speaker}:${line.text}:${line.announcer ? 1 : 0}`}>
        <div className="ff-cine-who">{line.name}</div>
        {line.text && <div className="ff-cine-text">“{line.text}”</div>}
      </div>
      {line.canSkip !== false && (
        <button type="button" className="ff-cine-skip pointer-events-auto" onClick={onSkip} data-ff-autofocus>
          Pular ▸
        </button>
      )}
    </div>
  );
}
