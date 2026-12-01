/**
 * Ajustes → Sistema: versão do jogo, progresso salvo (aparelho e nuvem), levar o progresso para
 * outro aparelho, relatório de erros e limpeza dos dados locais.
 */
import React, { useState, useSyncExternalStore } from 'react';
import { errorLog } from '../../services/errorLog';
import { saveStore, syncWithCloud, useCloudSave, useSave } from '../../services/save';
import { useAccountSnapshot } from '../../services/useAccount';
import { netcodePreference, setNetcodePreference } from '../../services/online';
import { BUILD_DATE, VERSION_LABEL } from '../../version';

const btn = 'min-h-[40px] px-3 border border-white/15 bg-[#1a1526] hover:bg-[#251e36] text-xs font-semibold text-stone-100 cursor-pointer';

export function SystemPanel() {
  const save = useSave();
  const cloud = useCloudSave();
  const account = useAccountSnapshot();
  const errors = useSyncExternalStore(errorLog.subscribe, () => errorLog.entries, () => errorLog.entries);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [netcode, setNetcode] = useState(netcodePreference());

  const achievements = Object.keys(save.achievements).length;
  const trials = Object.keys(save.trials).length;

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg(ok);
    } catch {
      setCode(text);
      setMsg('Copie o código do campo abaixo.');
    }
  };

  return (
    <div className="space-y-5 text-sm text-stone-200" data-testid="system-panel">
      <section>
        <h3 className="font-display text-lg font-extrabold text-amber-300">Versão</h3>
        <p className="mt-1 font-mono-num text-xs text-stone-300" data-testid="app-version">
          Família Fighter {VERSION_LABEL}
          {BUILD_DATE ? ` · ${BUILD_DATE}` : ''}
        </p>
      </section>

      <section>
        <h3 className="font-display text-lg font-extrabold text-amber-300">Progresso salvo</h3>
        <p className="mt-1 text-xs text-stone-300">
          {save.stats.fights} lutas · {save.stats.wins} vitórias · {achievements} conquistas · {trials} desafios · história capítulo{' '}
          {save.story.chapter + 1}
          {save.story.completed ? ' (concluída)' : ''}
        </p>
        <p className="mt-1 text-xs text-stone-400" data-testid="cloud-status">
          {!account.userId
            ? 'Só neste aparelho. Entre em "Minha conta" para guardar também na nuvem.'
            : cloud.state === 'syncing'
              ? 'Sincronizando com a nuvem…'
              : cloud.state === 'error'
                ? `Nuvem indisponível agora (${cloud.message}). O salvo local continua seguro.`
                : cloud.at
                  ? `Salvo na nuvem às ${new Date(cloud.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
                  : 'Conta conectada.'}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {account.userId && (
            <button type="button" className={btn} onClick={() => void syncWithCloud()}>
              Sincronizar agora
            </button>
          )}
          <button type="button" className={btn} onClick={() => void copy(saveStore.exportCode(), 'Código copiado! Cole no outro aparelho em "Importar".')}>
            Exportar progresso
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Cole aqui um código FF1-…"
            aria-label="Código de progresso"
            className="min-h-[40px] flex-1 border border-white/15 bg-black/30 px-2 font-mono-num text-xs"
          />
          <button
            type="button"
            className={btn}
            onClick={() => {
              const r = saveStore.importCode(code);
              setMsg(r.message);
              if (r.ok) setCode('');
            }}
          >
            Importar
          </button>
        </div>
        {msg && (
          <p className="mt-1 text-xs text-amber-200" role="status">
            {msg}
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-lg font-extrabold text-amber-300">Conexão do online</h3>
        <p className="mt-1 text-xs text-stone-300">
          Rollback: os dois aparelhos rodam a luta e o seu comando responde na hora, como nos jogos de luta profissionais.
          Clássico: quem cria a sala roda a luta e manda a imagem (use se a luta ficar travando).
        </p>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Conexão do online">
          {(['rollback', 'classic'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={netcode === v}
              data-testid={`netcode-${v}`}
              className={`${btn} ${netcode === v ? 'border-amber-400 bg-amber-400/15 text-amber-200' : ''}`}
              onClick={() => {
                setNetcodePreference(v);
                setNetcode(v);
              }}
            >
              {v === 'rollback' ? 'Rollback (recomendado)' : 'Clássico'}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-lg font-extrabold text-amber-300">Relatório de erros</h3>
        <p className="mt-1 text-xs text-stone-300" data-testid="error-count">
          {errors.length ? `${errors.length} registro(s) neste aparelho. O último: ${errors[errors.length - 1].message}` : 'Nenhum erro registrado.'}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => void copy(errorLog.report(), 'Relatório copiado.')}>
            Copiar relatório
          </button>
          {errors.length > 0 && (
            <button type="button" className={btn} onClick={() => errorLog.clear()}>
              Limpar registro
            </button>
          )}
        </div>
      </section>

      <section>
        <h3 className="font-display text-lg font-extrabold text-red-300">Zerar progresso deste aparelho</h3>
        <p className="mt-1 text-xs text-stone-400">Apaga conquistas, desafios e história daqui. O que está na nuvem não é apagado.</p>
        {confirmReset ? (
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={`${btn} border-red-400/60 text-red-200`}
              onClick={() => {
                saveStore.reset();
                setConfirmReset(false);
                setMsg('Progresso deste aparelho zerado.');
              }}
            >
              Sim, zerar
            </button>
            <button type="button" className={btn} onClick={() => setConfirmReset(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" className={`${btn} mt-2`} onClick={() => setConfirmReset(true)}>
            Zerar progresso…
          </button>
        )}
      </section>
    </div>
  );
}
