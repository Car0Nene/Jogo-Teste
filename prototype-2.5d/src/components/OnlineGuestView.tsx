import React, { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../engine/GameEngine';
import type { GameSettings } from '../data/settings';
import { GuestInput } from '../services/onlineInput';
import { onlineSession } from '../services/online';
import { FightHud } from './FightHud';

interface OnlineGuestViewProps {
  hud: HudSnapshot | null;
  settings: GameSettings;
  pingMs: number | null;
  rematch: { me: boolean; peer: boolean };
  hostNick: string;
  onToggleMute: () => void;
  onMenu: () => void;
}

/**
 * Tela do convidado: a cena é desenhada pelo motor local em modo espelho (por baixo desta camada);
 * aqui ficam o placar, o ping e os comandos, que vão para o anfitrião.
 */
export function OnlineGuestView({ hud, settings, pingMs, rematch, hostNick, onToggleMute, onMenu }: OnlineGuestViewProps) {
  const inputRef = useRef<GuestInput | null>(null);

  useEffect(() => {
    const input = new GuestInput(settings.keyBindings, settings.gamepadEnabled, {
      holds: (set) => onlineSession.sendHolds(set),
      press: (a) => onlineSession.sendPress(a),
    });
    inputRef.current = input;
    return () => {
      input.dispose();
      inputRef.current = null;
    };
  }, [settings.keyBindings, settings.gamepadEnabled]);

  return (
    <div className="fixed inset-0 z-10" data-testid="online-guest-view">
      {!hud && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-stone-200 [text-shadow:0_1px_3px_#000]">Sincronizando com {hostNick}…</div>
      )}
      <div className="pointer-events-none absolute bottom-[86px] left-1/2 z-30 -translate-x-1/2 rounded bg-black/60 px-2 py-0.5 text-[11px] text-stone-300">
        Online · {pingMs !== null ? `${pingMs} ms` : '—'}
      </div>
      {hud && (
        <FightHud
          hud={hud}
          gameMode="online"
          muted={settings.muted}
          hudScale={settings.hudScale}
          keyBindings={settings.keyBindings}
          touchScale={settings.touchScale}
          touchOpacity={settings.touchOpacity}
          touchLefty={settings.touchLefty}
          meSlot="p2"
          rematchState={rematch}
          onToggleMute={onToggleMute}
          onPause={onMenu}
          onSkipIntro={() => onlineSession.sendPress('light')}
          onVirtualHold={(_p, act, down) => inputRef.current?.setTouchHold(act, down)}
          onVirtualPress={(_p, act) => inputRef.current?.touchPress(act)}
          onRematch={() => onlineSession.requestRematch()}
          onBackToSelect={() => onlineSession.endFight()}
        />
      )}
    </div>
  );
}
