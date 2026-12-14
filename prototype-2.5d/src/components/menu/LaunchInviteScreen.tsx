import { useEffect, useRef, useState } from 'react';
import { Download, Play, Swords, Volume2, VolumeX } from 'lucide-react';
import { assetUrl } from '../../assetUrl';
import { LAUNCH_DATE_LABEL, type LaunchInvite } from '../../data/launch';
import { soundEngine } from '../../engine/audio';
import { installState, onInstallChange, promptInstall } from '../../platform/install';

/** navegador embutido de app (WhatsApp, Instagram, Facebook): não instala, precisa abrir no navegador */
const inAppBrowser = () => typeof navigator !== 'undefined' && /; wv\)|WhatsApp|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/**
 * Tela do convite de lançamento: abre quando alguém toca no link do WhatsApp.
 * Convite pessoal: mostra o lutador da pessoa e o botão JOGAR já entra no arcade com ele.
 */
export function LaunchInviteScreen({
  invite,
  onPlay,
  onMenu,
}: {
  invite: LaunchInvite;
  onPlay: () => void;
  onMenu: () => void;
}) {
  const guest = invite.kind === 'guest' ? invite.guest : null;
  const [muted, setMuted] = useState(true);
  const [videoOk, setVideoOk] = useState(true);
  const [install, setInstall] = useState(installState());
  const [installedNow, setInstalledNow] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const off = onInstallChange(() => setInstall(installState()));
    return () => {
      off();
    };
  }, []);
  const embedded = inAppBrowser();
  // instalar primeiro (o jogo funciona melhor como app); quem já está no app vai direto ao JOGAR
  const installFirst = install !== 'installed' && !installedNow && (install === 'prompt' || install === 'ios' || isAndroid());

  const doInstall = async () => {
    soundEngine.playUi('confirm');
    if (await promptInstall()) {
      setInstalledNow(true);
      setInstall(installState());
    }
  };

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted) {
      soundEngine.stopMusic();
      v.currentTime = 0;
      void v.play().catch(() => {});
    }
    setMuted(v.muted);
  };

  const play = () => {
    video.current?.pause();
    soundEngine.playUi('confirm');
    onPlay();
  };

  const title = guest
    ? `${guest.name.toUpperCase()}, ${guest.feminino ? 'SUA LUTADORA' : 'SEU LUTADOR'} ESTÁ ${guest.feminino ? 'PRONTA' : 'PRONTO'}!`
    : 'O JOGO DA FAMÍLIA ESTÁ NO AR!';

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto bg-[#07050b] text-stone-100 animate-screen-in pointer-events-auto"
      data-testid="launch-invite"
      role="dialog"
      aria-modal="true"
      aria-label="Convite de lançamento"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,140,30,0.28),transparent_60%)]"
      />
      <div className="relative mx-auto flex min-h-full w-full max-w-5xl flex-col items-center gap-4 px-4 py-5 sm:py-8">
        <div className="text-center">
          <div className="font-mono-num text-xs uppercase tracking-[0.3em] text-amber-300">Lançamento oficial · {LAUNCH_DATE_LABEL}</div>
          <h1 className="mt-2 font-display text-4xl font-black italic uppercase leading-none tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-[#fff7d6] via-[#ffb21a] to-[#ff5a00] sm:text-6xl">
            Família Fighter
          </h1>
          <div className="mx-auto mt-2 h-1.5 w-64 -skew-x-[20deg] bg-gradient-to-r from-transparent via-[#ff3d5a] to-transparent" />
        </div>

        <div className="flex w-full flex-col items-center gap-5 md:flex-row md:items-stretch md:justify-center">
          {guest && (
            <img
              src={assetUrl(`/assets/portraits/${guest.id}.webp?v=r2`)}
              alt={guest.name}
              data-testid="launch-portrait"
              className="h-56 w-auto shrink-0 object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.8)] sm:h-72 md:h-[420px]"
            />
          )}
          <div className="flex w-full max-w-md flex-col gap-3">
            <h2 className="text-center font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl md:text-left" data-testid="launch-title">
              {title}
            </h2>
            {installFirst && (
              <div className="flex flex-col gap-2 border border-emerald-400/50 bg-[#0c2416]/90 p-3" data-testid="launch-install">
                <div className="text-sm font-extrabold uppercase tracking-wider text-emerald-300">1º passo: instalar o jogo</div>
                {install === 'prompt' ? (
                  <>
                    <p className="text-sm text-stone-200">Fica com ícone na tela, abre em tela cheia e roda melhor do que no navegador.</p>
                    <button
                      type="button"
                      data-testid="launch-install-btn"
                      onClick={doInstall}
                      className="flex min-h-[60px] items-center justify-center gap-3 bg-[#25d366] px-6 font-display text-2xl font-black italic uppercase text-stone-950 ff-chamfer-sm cursor-pointer"
                    >
                      <Download className="h-7 w-7" /> Instalar o jogo
                    </button>
                  </>
                ) : install === 'ios' ? (
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-100">
                    {embedded && <li>Toque nos <b>três pontinhos</b> (ou no ícone da bússola) e escolha <b>Abrir no Safari</b>.</li>}
                    <li>No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li>
                    <li>Escolha <b>Adicionar à Tela de Início</b> e depois <b>Adicionar</b>.</li>
                    <li>Abra o <b>Família Fighter</b> pelo ícone novo na tela.</li>
                  </ol>
                ) : (
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-100">
                    {embedded && <li>Toque nos <b>três pontinhos ⋮</b> lá em cima e escolha <b>Abrir no Chrome</b>.</li>}
                    <li>No Chrome, espere o botão verde <b>Instalar o jogo</b> aparecer aqui — ou toque em <b>⋮ → Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</li>
                    <li>Abra o <b>Família Fighter</b> pelo ícone novo na tela.</li>
                  </ol>
                )}
              </div>
            )}
            {installedNow && (
              <div className="border border-emerald-400/50 bg-[#0c2416]/90 p-3 text-sm text-emerald-100" data-testid="launch-installed">
                Jogo instalado! Da próxima vez, abra pelo ícone <b>Família Fighter</b> na tela do celular.
              </div>
            )}
            {videoOk && (
              <div className="relative overflow-hidden border border-white/15 bg-black">
                <video
                  ref={video}
                  src={assetUrl('/promo/trailer.mp4?v=6')}
                  poster={assetUrl('/promo/og.jpg')}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onError={() => setVideoOk(false)}
                  className="aspect-video w-full object-cover"
                />
                <button
                  type="button"
                  onClick={toggleSound}
                  className="absolute bottom-2 right-2 flex min-h-[40px] items-center gap-1.5 bg-black/70 px-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {muted ? 'Ouvir o trailer' : 'Som ligado'}
                </button>
              </div>
            )}
            <button
              type="button"
              data-testid="launch-play"
              data-ff-autofocus=""
              onClick={play}
              className={`flex items-center justify-center gap-3 bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 px-6 font-display font-black italic uppercase text-stone-950 shadow-[0_8px_30px_rgba(251,191,36,0.45)] ff-chamfer-sm cursor-pointer ${installFirst ? 'min-h-[52px] text-lg' : 'min-h-[64px] text-2xl animate-pulse'}`}
            >
              {guest ? <Swords className="h-7 w-7" /> : <Play className="h-7 w-7" />}
              {installFirst ? (guest ? `Jogar com ${guest.name} aqui mesmo` : 'Jogar aqui mesmo') : guest ? `Jogar com ${guest.name}` : 'Jogar agora'}
            </button>
            <button
              type="button"
              data-testid="launch-menu"
              onClick={() => {
                video.current?.pause();
                soundEngine.playUi('select');
                if (!muted) soundEngine.startMusic('theme', 0.8);
                onMenu();
              }}
              className="min-h-[44px] border border-white/20 bg-[#14101c] px-3 text-sm font-bold uppercase tracking-wide cursor-pointer ff-chamfer-sm"
            >
              {guest ? 'Escolher outro lutador' : 'Ver os modos'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
