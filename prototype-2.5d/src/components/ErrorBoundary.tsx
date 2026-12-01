/**
 * Rede de segurança da interface: se uma tela quebrar, o jogo mostra uma tela de recuperação em vez
 * de ficar em branco. O erro vai para o registro local (Ajustes → Sistema → Relatório de erros).
 */
import React from 'react';
import { errorLog, reportError } from '../services/errorLog';
import { saveStore } from '../services/save';
import { VERSION_LABEL } from '../version';

interface State {
  error: Error | null;
  copied: boolean;
  retries: number;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null, copied: false, retries: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportError('react', error, `tela: ${info.componentStack?.split('\n').find((l) => l.trim())?.trim() ?? '?'}`);
    // o progresso nunca se perde por uma tela quebrada
    try {
      saveStore.flush();
    } catch {
      /* ok */
    }
  }

  private retry = () => {
    this.setState((s) => ({ error: null, copied: false, retries: s.retries + 1 }));
  };

  private reload = () => {
    try {
      const url = new URL(location.href);
      url.searchParams.set('nointro', '1');
      location.replace(url.toString());
    } catch {
      location.reload();
    }
  };

  private copy = async () => {
    try {
      await navigator.clipboard.writeText(errorLog.report());
      this.setState({ copied: true });
    } catch {
      /* sem área de transferência: o relatório continua em Ajustes */
    }
  };

  render() {
    if (!this.state.error) return <React.Fragment key={this.state.retries}>{this.props.children}</React.Fragment>;
    return (
      <div
        role="alertdialog"
        aria-labelledby="ff-crash-title"
        data-ff-layer="10"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#09070e] p-6 text-stone-100"
      >
        <div className="w-full max-w-md border-2 border-amber-400/60 bg-[#100d18] p-6 text-center shadow-2xl">
          <div className="text-4xl" aria-hidden>
            🥊
          </div>
          <h1 id="ff-crash-title" className="mt-2 font-display text-3xl font-extrabold text-amber-300">
            Opa, levamos um golpe!
          </h1>
          <p className="mt-2 text-sm text-stone-300">
            Uma tela do jogo falhou. Seu progresso está salvo. Tente de novo ou volte ao menu.
          </p>
          <p className="mt-2 break-words font-mono-num text-xs text-stone-500">{this.state.error.message}</p>
          <div className="mt-5 grid gap-2.5">
            <button type="button" data-ff-autofocus onClick={this.state.retries < 2 ? this.retry : this.reload} className="min-h-[44px] bg-amber-400 font-bold text-stone-950">
              {this.state.retries < 2 ? 'Tentar de novo' : 'Recarregar o jogo'}
            </button>
            <button type="button" data-ff-back onClick={this.reload} className="min-h-[42px] border border-white/15 bg-[#1a1526] text-sm font-semibold">
              Voltar ao menu
            </button>
            <button type="button" onClick={this.copy} className="min-h-[42px] border border-white/10 bg-transparent text-xs text-stone-300">
              {this.state.copied ? 'Relatório copiado!' : 'Copiar relatório do erro'}
            </button>
          </div>
          <p className="mt-4 text-xs text-stone-500">{VERSION_LABEL}</p>
        </div>
      </div>
    );
  }
}
