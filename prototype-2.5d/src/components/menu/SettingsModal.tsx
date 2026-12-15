import { gpuProfile, litePreference, setLitePreference } from '../../platform/gpuProfile';
import { SystemPanel } from './SystemPanel';
import { InputHints } from '../InputHints';
import { useEffect, useState } from 'react';
import {
  Gamepad2,
  Keyboard,
  Maximize2,
  Info,
  Minimize2,
  Monitor,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_KEY_BINDINGS,
  DEFAULT_SETTINGS,
  formatKeyCode,
  GameSettings,
  GraphicsQuality,
  HudScale,
  Player1KeyBindings,
  ComboAssist,
  ResolutionScale,
} from '../../data/settings';
import { soundEngine } from '../../engine/audio';
import { InterfaceSettings } from './InterfaceSettings';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

type TabId = 'audio' | 'display' | 'controls' | 'system';

const KEY_LABELS: Array<{ key: keyof Player1KeyBindings; label: string }> = [
  { key: 'left', label: 'Mover Esquerda' },
  { key: 'right', label: 'Mover Direita' },
  { key: 'up', label: 'Pular' },
  { key: 'down', label: 'Agachar / Sub-Especial' },
  { key: 'guard', label: 'Defesa' },
  { key: 'light', label: 'Golpe Leve' },
  { key: 'heavy', label: 'Golpe Forte' },
  { key: 'special', label: 'Especial' },
  { key: 'grab', label: 'Agarrar' },
  { key: 'taunt', label: 'Provocar / Oração (↓)' },
];

export function SettingsModal({
  settings,
  onUpdate,
  isFullscreen,
  onToggleFullscreen,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<TabId>('audio');
  const [rebindingKey, setRebindingKey] = useState<keyof Player1KeyBindings | null>(null);
  const [connectedPad, setConnectedPad] = useState<string | null>(null);

  // Poll connected gamepad info live when controls tab is open
  useEffect(() => {
    const checkPads = () => {
      if (typeof navigator === 'undefined' || !navigator.getGamepads) {
        setConnectedPad(null);
        return;
      }
      const gp = navigator.getGamepads()?.[0];
      setConnectedPad(gp && gp.connected ? gp.id : null);
    };
    checkPads();
    const id = window.setInterval(checkPads, 700);
    window.addEventListener('gamepadconnected', checkPads);
    window.addEventListener('gamepaddisconnected', checkPads);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('gamepadconnected', checkPads);
      window.removeEventListener('gamepaddisconnected', checkPads);
    };
  }, []);

  // Capture key press for remapping
  useEffect(() => {
    if (!rebindingKey) return;
    const onKey = (e: KeyboardEvent) => {
      // controle (teclas sintéticas) não vira atalho de teclado; B/Esc cancela
      if (!e.isTrusted && e.code !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebindingKey(null);
        return;
      }
      soundEngine.playUi('select');
      onUpdate({
        ...settings,
        keyBindings: {
          ...settings.keyBindings,
          [rebindingKey]: e.code,
        },
      });
      setRebindingKey(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rebindingKey, settings, onUpdate]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (rebindingKey) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'PageUp' || e.code === 'PageDown') {
        // LB / RB (L1 / R1) no controle trocam de aba
        e.preventDefault();
        const order: TabId[] = ['audio', 'display', 'controls', 'system'];
        setTab((cur) => order[(order.indexOf(cur) + (e.code === 'PageDown' ? 1 : order.length - 1)) % order.length]);
        soundEngine.playUi('hover');
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose, rebindingKey]);

  const setVolume = (
    field: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'voiceVolume',
    pct: number
  ) => {
    onUpdate({
      ...settings,
      [field]: Math.max(0, Math.min(1, pct / 100)),
    });
  };

  return (
    <div data-ff-layer="3" className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 animate-screen-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configurações do Jogo"
        className="w-full max-w-[780px] max-h-[90vh] flex flex-col bg-[#100d18] border-2 border-amber-400/50 shadow-2xl ff-chamfer overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#171223] border-b border-white/10">
          <div>
            <div className="text-xs font-mono-num uppercase tracking-[0.22em] text-amber-300">
              FAMÍLIA FIGHTER
            </div>
            <h2 className="font-display font-extrabold text-3xl text-white leading-none">
              CONFIGURAÇÕES
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('hover');
              onClose();
            }}
            aria-label="Fechar configurações"
            data-ff-back
            className="w-10 h-10 bg-[#0d0a14] border border-white/15 hover:border-amber-400 flex items-center justify-center text-stone-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div role="tablist" data-ff-group className="flex border-b border-white/10 bg-[#0c0913] px-4 pt-2 gap-1">
          {(
            [
              { id: 'audio', label: 'Áudio', icon: <Volume2 className="w-4 h-4" /> },
              { id: 'display', label: 'Vídeo & Tela', icon: <Monitor className="w-4 h-4" /> },
              { id: 'controls', label: 'Controles', icon: <Gamepad2 className="w-4 h-4" /> },
              { id: 'system', label: 'Sistema', icon: <Info className="w-4 h-4" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                soundEngine.playUi('hover');
                setTab(t.id);
              }}
              className={`px-4 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'border-amber-400 text-amber-300 bg-[#151120]'
                  : 'border-transparent text-stone-400 hover:text-stone-100'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-[#161221] border border-white/10 p-4">
                <div>
                  <div className="text-sm font-bold text-white">Som Geral</div>
                  <div className="text-xs text-stone-400">
                    Silenciar música, efeitos e vozes instantaneamente
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate({ ...settings, muted: !settings.muted });
                  }}
                  className={`px-4 py-2 min-h-[42px] font-bold text-xs uppercase flex items-center gap-2 border cursor-pointer ${
                    settings.muted
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-amber-400 border-amber-300 text-stone-950'
                  }`}
                >
                  {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  {settings.muted ? 'Silenciado' : 'Ativo'}
                </button>
              </div>

              {(
                [
                  { id: 'masterVolume', label: 'Volume Master', val: settings.masterVolume },
                  { id: 'musicVolume', label: 'Volume da Música', val: settings.musicVolume },
                  { id: 'sfxVolume', label: 'Efeitos Sonoros (SFX)', val: settings.sfxVolume },
                  { id: 'voiceVolume', label: 'Vozes & Narrador', val: settings.voiceVolume },
                ] as const
              ).map((slider) => {
                const pct = Math.round(slider.val * 100);
                return (
                  <label key={slider.id} className="block bg-[#161221] border border-white/10 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-stone-100">{slider.label}</span>
                      <span className="font-mono-num text-sm font-bold text-amber-300">
                        {pct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={pct}
                      onChange={(e) => setVolume(slider.id, Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </label>
                );
              })}

              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="text-sm font-bold text-white">Narrador</div>
                <div className="text-xs text-stone-400 mb-3">Idioma do locutor das lutas (rounds, nomes, K.O.)</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['en', 'Inglês'],
                      ['pt', 'Português'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`narrator-${id}`}
                      onClick={() => {
                        onUpdate({ ...settings, narratorLang: id });
                        soundEngine.setNarration({ lang: id });
                        soundEngine.playAnnouncer('fight');
                      }}
                      className={`py-2.5 min-h-[42px] text-xs font-extrabold uppercase border cursor-pointer ${
                        settings.narratorLang === id
                          ? 'bg-amber-400 text-stone-950 border-amber-300'
                          : 'bg-[#0e0b16] text-stone-300 border-white/15 hover:border-white/35'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#161221] border border-white/10 p-4">
                <div>
                  <div className="text-sm font-bold text-white">Comentarista</div>
                  <div className="text-xs text-stone-400">Comenta combos, arremessos e golpes de família (em português)</div>
                </div>
                <button
                  type="button"
                  data-testid="commentator-toggle"
                  onClick={() => {
                    const on = !settings.commentator;
                    onUpdate({ ...settings, commentator: on });
                    soundEngine.setNarration({ commentator: on });
                    if (on) soundEngine.playCommentary('combo');
                  }}
                  className={`px-4 py-2 min-h-[42px] font-bold text-xs uppercase cursor-pointer border ${
                    settings.commentator ? 'bg-amber-400 text-stone-950 border-amber-300' : 'bg-[#0e0b16] text-stone-300 border-white/15'
                  }`}
                >
                  {settings.commentator ? 'Ligado' : 'Desligado'}
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('confirm');
                    soundEngine.playAnnouncer('fight');
                  }}
                  className="px-4 py-2 min-h-[40px] bg-[#1b1628] hover:bg-[#272038] border border-white/15 text-xs font-bold uppercase text-amber-200 cursor-pointer"
                >
                  Testar Áudio do Narrador
                </button>
              </div>
            </div>
          )}

          {tab === 'display' && (
            <div className="space-y-4">
              {/* Conforto: opções desligadas por padrão */}
              {(
                [
                  ['calmEffects', 'Menos tremor e sem clarões', 'Tela treme bem menos e some com os flashes brancos (bom para quem se incomoda com luz piscando)'],
                  ['bigBanners', 'Letreiros maiores', 'ROUND, LUTE!, K.O. e o contador de combo em tamanho maior (bom no celular)'],
                ] as const
              ).map(([key, title, desc]) => (
                <div key={key} className="flex items-center justify-between gap-3 bg-[#161221] border border-white/10 p-4">
                  <div>
                    <div className="text-sm font-bold text-white">{title}</div>
                    <div className="text-xs text-stone-400">{desc}</div>
                  </div>
                  <button
                    type="button"
                    data-testid={`comfort-${key}`}
                    aria-pressed={settings[key]}
                    onClick={() => onUpdate({ ...settings, [key]: !settings[key] })}
                    className={`shrink-0 px-4 py-2 min-h-[42px] font-bold text-xs uppercase cursor-pointer border ${
                      settings[key] ? 'bg-amber-400 text-stone-950 border-amber-300' : 'bg-[#0e0b16] text-stone-300 border-white/15'
                    }`}
                  >
                    {settings[key] ? 'Ligado' : 'Desligado'}
                  </button>
                </div>
              ))}

              {/* Fullscreen */}
              <div className="flex items-center justify-between bg-[#161221] border border-white/10 p-4">
                <div>
                  <div className="text-sm font-bold text-white">Tela Cheia</div>
                  <div className="text-xs text-stone-400">
                    Expandir o jogo para preencher toda a tela do monitor
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="px-4 py-2 min-h-[42px] bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs uppercase flex items-center gap-2 cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  {isFullscreen ? 'Sair da Tela Cheia' : 'Ativar Tela Cheia'}
                </button>
              </div>

              {/* Graphics Quality */}
              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="text-sm font-bold text-white">Qualidade Gráfica 2.5D</div>
                <div className="text-xs text-stone-400 mb-3">
                  Controla sombras em tempo real, partículas atmosféricas e nitidez de iluminação. Na Baixa, os
                  lutadores usam imagens mais leves (bom para celular que fecha sozinho ou esquenta).
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', label: 'Baixa' },
                      { id: 'medium', label: 'Média' },
                      { id: 'high', label: 'Alta' },
                    ] as Array<{ id: GraphicsQuality; label: string }>
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUi('hover');
                        onUpdate({ ...settings, graphicsQuality: q.id });
                      }}
                      className={`py-2.5 min-h-[42px] text-xs font-extrabold uppercase border cursor-pointer ${
                        settings.graphicsQuality === q.id
                          ? 'bg-amber-400 text-stone-950 border-amber-300'
                          : 'bg-[#0e0b16] text-stone-300 border-white/15 hover:border-white/35'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Modo leve (Xbox / celular fraco) */}
              <LiteModeSetting />

              {/* Render Resolution Scale */}
              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="text-sm font-bold text-white">Resolução de Renderização</div>
                <div className="text-xs text-stone-400 mb-3">
                  Ajuste a escala de pixels da arena 3D para desempenho ou nitidez máxima
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 0.75, label: '0.75× (Desempenho)' },
                      { id: 1, label: '1.0× (Nativa)' },
                      { id: 1.5, label: '1.5× (Alta Definição)' },
                    ] as Array<{ id: ResolutionScale; label: string }>
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUi('hover');
                        onUpdate({ ...settings, resolutionScale: r.id });
                      }}
                      className={`py-2.5 min-h-[42px] text-xs font-extrabold uppercase border cursor-pointer ${
                        settings.resolutionScale === r.id
                          ? 'bg-amber-400 text-stone-950 border-amber-300'
                          : 'bg-[#0e0b16] text-stone-300 border-white/15 hover:border-white/35'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* HUD Scale */}
              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="text-sm font-bold text-white">Escala da Interface de Luta (HUD)</div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {([0.9, 1, 1.1] as HudScale[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => {
                        soundEngine.playUi('hover');
                        onUpdate({ ...settings, hudScale: sc });
                      }}
                      className={`py-2 min-h-[40px] text-xs font-mono-num font-bold border cursor-pointer ${
                        settings.hudScale === sc
                          ? 'bg-amber-400 text-stone-950 border-amber-300'
                          : 'bg-[#0e0b16] text-stone-300 border-white/15'
                      }`}
                    >
                      {Math.round(sc * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'display' && (
            <div className="mt-5">
              <InterfaceSettings settings={settings} onUpdate={onUpdate} />
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-4">
              {/* Gamepad Detection */}
              <div className="bg-[#161221] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-amber-400" />
                    Controle / Gamepad
                  </div>
                  <div className="text-xs text-stone-300 mt-1">
                    {connectedPad
                      ? `Conectado: ${connectedPad}`
                      : 'Nenhum controle detectado. Conecte via USB/Bluetooth e aperte um botão.'}
                  </div>
                  <div className="text-xs text-stone-400 mt-1 leading-relaxed">
                    Padrão (estilo SF6 Moderno): Analógico/D-Pad Mover · A/✕ Leve · X/□ Forte · Y/△ Especial · B/○ Pular ·
                    LB/L1 Agarrar · RB/R1 Defesa · LT/L2 Sub-especial · RT/R2 (segurar) Combo assistido · View/Share Provocar · Start Pausar.
                    No Versus local, o 2º controle é o Jogador 2.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({ ...settings, gamepadEnabled: !settings.gamepadEnabled })
                  }
                  className={`px-4 py-2 min-h-[40px] text-xs font-bold uppercase border shrink-0 cursor-pointer ${
                    settings.gamepadEnabled
                      ? 'bg-amber-400 text-stone-950 border-amber-300'
                      : 'bg-[#0e0b16] text-stone-400 border-white/15'
                  }`}
                >
                  {settings.gamepadEnabled ? 'Gamepad Ativo' : 'Gamepad Desativado'}
                </button>
              </div>

              {/* Combo assistido */}
              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="text-sm font-bold text-white">Combo assistido (estilo “Moderno”)</div>
                <div className="text-xs text-stone-300 mt-1">
                  Depois que o primeiro golpe acerta, apertar qualquer botão de ataque continua a sequência (Leve → Médio → Forte).
                  No “Automático” fica ligado no toque e desligado no teclado/controle — no controle, segure RT/R2 para ligar na hora.
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {(['auto', 'on', 'off'] as ComboAssist[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={settings.comboAssist === m}
                      onClick={() => {
                        soundEngine.playUi('hover');
                        onUpdate({ ...settings, comboAssist: m });
                      }}
                      className={`py-2 min-h-[40px] text-xs font-bold uppercase border cursor-pointer ${
                        settings.comboAssist === m ? 'bg-amber-400 text-stone-950 border-amber-300' : 'bg-[#0e0b16] text-stone-300 border-white/15'
                      }`}
                    >
                      {m === 'auto' ? 'Automático' : m === 'on' ? 'Ligado' : 'Desligado'}
                    </button>
                  ))}
                </div>
              </div>

              {/* P1 Keyboard Remapper */}
              <div className="bg-[#161221] border border-white/10 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Keyboard className="w-4 h-4 text-amber-400" />
                    Teclado · Jogador 1 (1P)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('confirm');
                      onUpdate({
                        ...settings,
                        keyBindings: { ...DEFAULT_KEY_BINDINGS },
                      });
                    }}
                    className="text-xs text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar Padrão
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEY_LABELS.map((item) => {
                    const editing = rebindingKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setRebindingKey(item.key)}
                        className={`flex items-center justify-between px-3 py-2.5 min-h-[42px] border text-xs cursor-pointer ${
                          editing
                            ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                            : 'bg-[#0e0b16] border-white/10 hover:border-white/30 text-stone-200'
                        }`}
                      >
                        <span className="font-medium">{item.label}</span>
                        <span className="font-mono-num font-bold px-2 py-0.5 bg-[#1b1628] border border-white/15 text-amber-300">
                          {editing ? 'Pressione uma tecla...' : formatKeyCode(settings.keyBindings[item.key])}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* P2 Reference */}
              <div className="bg-[#161221] border border-white/10 p-4 text-xs text-stone-300">
                <strong className="text-sky-300">Jogador 2 (Versus Local):</strong> ←/→ Mover · ↑ Pular · ↓ Agachar · U ou Num1 Leve · P ou Num2 Forte · Num3 ou / Especial · O ou Num4 Defesa · Num0 Agarrar
              </div>
            </div>
          )}
          {tab === 'system' && <SystemPanel />}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-[#151120] border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('confirm');
              onUpdate({
                ...DEFAULT_SETTINGS,
                keyBindings: { ...DEFAULT_KEY_BINDINGS },
              });
            }}
            className="text-xs font-semibold text-stone-400 hover:text-stone-100 cursor-pointer"
          >
            Redefinir Tudo
          </button>

          <InputHints className="hidden sm:flex" items={[['tabs', 'Abas'], ['nav', 'Navegar'], ['change', 'Ajustar'], ['back', 'Fechar']]} />

          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('select');
              onClose();
            }}
            className="px-6 py-2 min-h-[42px] bg-amber-400 hover:bg-amber-300 text-stone-950 font-display font-extrabold text-lg tracking-wider cursor-pointer ff-chamfer-sm"
          >
            SALVAR E FECHAR
          </button>
        </div>
      </div>
    </div>
  );
}


/** Modo leve: atlas menores, sem sombras e tela ~720p. Vale ao reabrir o jogo. */
function LiteModeSetting() {
  const [pref, setPref] = useState<boolean | null>(() => litePreference());
  const wanted = pref === null ? gpuProfile.xbox : pref;
  const changed = wanted !== gpuProfile.lite;
  const options: Array<{ id: 'auto' | 'on' | 'off'; label: string }> = [
    { id: 'auto', label: 'Automático' },
    { id: 'on', label: 'Ligado' },
    { id: 'off', label: 'Desligado' },
  ];
  const current = pref === null ? 'auto' : pref ? 'on' : 'off';
  return (
    <div className="bg-[#161221] border border-white/10 p-4">
      <div className="text-sm font-bold text-white">Modo Leve</div>
      <div className="text-xs text-stone-400 mb-3">
        Para celular que engasga e para o navegador do Xbox: texturas menores, sem sombras e tela em ~720p.
        {gpuProfile.lite ? ' Ligado agora.' : ''}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              soundEngine.playUi('hover');
              const next = o.id === 'auto' ? null : o.id === 'on';
              setLitePreference(next);
              setPref(next);
            }}
            className={`py-2.5 min-h-[42px] text-xs font-extrabold uppercase border cursor-pointer ${
              current === o.id
                ? 'bg-amber-400 text-stone-950 border-amber-300'
                : 'bg-[#0e0b16] text-stone-300 border-white/15 hover:border-white/35'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {changed && (
        <button
          type="button"
          onClick={() => {
            const url = new URL(location.href);
            url.searchParams.set('nointro', '1');
            url.searchParams.delete('leve');
            location.replace(url.toString());
          }}
          className="mt-3 w-full min-h-[42px] border border-amber-300/70 text-xs font-extrabold uppercase text-amber-200"
        >
          Reabrir o jogo para aplicar
        </button>
      )}
    </div>
  );
}
