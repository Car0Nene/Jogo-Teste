/**
 * Qual quadro de uma animação de golpe aparece em cada instante (função pura).
 *
 * Usada pelo desenho (characterBuilder) e pela simulação (caixas de acerto tiradas do desenho), para
 * que o braço/perna esticado na tela seja exatamente o que acerta e o que pode ser punido.
 *
 * Tempo à moda dos clássicos de fliperama (SF2/SF3, KOF): cada quadro tem a sua duração, não todos
 * iguais. Na preparação os primeiros quadros passam rápido e a pose de "carregar o golpe" (a última
 * antes do impacto) fica segura; o impacto entra de estalo e fica parado nos quadros ativos; depois o
 * golpe "assenta" (a pose esticada segura mais um pouco), a pose de volta também segura, e o último
 * quadro (voltando à guarda) passa rápido.
 */
export interface MoveTiming {
  startup: number;
  active: number;
  recovery: number;
}

/** Fração do tempo de recuperação em que a pose de impacto ainda fica congelada. */
export const STRIKE_HOLD = 0.35;

/**
 * Índice do quadro dentro de `count` quadros, dado o progresso k (0..1), com pesos crescentes
 * (o último segura mais: 1,2,3...) ou decrescentes (o primeiro segura mais: ...,3,2,1).
 */
function weighted(count: number, k: number, rising: boolean): number {
  if (count <= 1) return 0;
  const total = (count * (count + 1)) / 2;
  let acc = 0;
  const target = Math.min(0.999, Math.max(0, k)) * total;
  for (let i = 0; i < count; i++) {
    acc += rising ? i + 1 : count - i;
    if (target < acc) return i;
  }
  return count - 1;
}

export function attackFrameIndex(n: number, t: number, timing?: MoveTiming, peak?: number): number {
  if (n <= 1) return 0;
  const su = timing?.startup ?? 0.08;
  const act = timing?.active ?? 0.1;
  const rec = timing?.recovery ?? 0.18;
  if (peak !== undefined && n >= 3 && peak > 0 && peak < n) {
    // preparação: quadros 0..peak-1, a pose de carga (peak-1) segura mais
    if (t < su) return weighted(peak, t / Math.max(0.01, su), true);
    if (t < su + act) return peak;
    const after = n - 1 - peak;
    if (after <= 0) return peak;
    // o golpe assenta: o impacto fica congelado no começo da recuperação
    const k = Math.min(0.999, (t - su - act) / Math.max(0.01, rec));
    if (k < STRIKE_HOLD) return peak;
    // volta à guarda: a primeira pose de volta segura, a última passa rápido
    return peak + 1 + weighted(after, (k - STRIKE_HOLD) / (1 - STRIKE_HOLD), false);
  }
  if (t < su) return weighted(n - 1, t / Math.max(0.01, su), true);
  if (t < su + act + rec * 0.6) return n - 1;
  return 0;
}
