/**
 * Qual quadro de uma animação de golpe aparece em cada instante (função pura).
 *
 * Usada pelo desenho (characterBuilder) e pela simulação (caixas de acerto tiradas do desenho), para
 * que o braço/perna esticado na tela seja exatamente o que acerta e o que pode ser punido.
 */
export interface MoveTiming {
  startup: number;
  active: number;
  recovery: number;
}

export function attackFrameIndex(n: number, t: number, timing?: MoveTiming, peak?: number): number {
  if (n <= 1) return 0;
  const su = timing?.startup ?? 0.08;
  const act = timing?.active ?? 0.1;
  const rec = timing?.recovery ?? 0.18;
  if (peak !== undefined && n >= 3 && peak > 0 && peak < n) {
    // animação rica: preparação -> impacto nos quadros ativos -> volta à guarda na recuperação
    if (t < su) return Math.min(peak - 1, Math.floor((t / Math.max(0.01, su)) * peak));
    if (t < su + act) return peak;
    const after = n - 1 - peak;
    if (after <= 0) return peak;
    // segura o impacto um pouco na recuperação (o golpe "assenta") e só então volta à guarda
    const k = Math.min(0.999, (t - su - act) / Math.max(0.01, rec));
    if (k < 0.35) return peak;
    return Math.min(n - 1, peak + 1 + Math.floor(((k - 0.35) / 0.65) * after));
  }
  if (t < su) return Math.min(n - 2, Math.floor((t / Math.max(0.01, su)) * (n - 1)));
  if (t < su + act + rec * 0.6) return n - 1;
  return 0;
}
