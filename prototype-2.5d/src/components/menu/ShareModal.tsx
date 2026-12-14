import { useEffect, useState } from 'react';
import { Copy, Download, MessageCircle, Share2, X } from 'lucide-react';
import { soundEngine } from '../../engine/audio';
import { LAUNCH_GUESTS, launchLink, launchMessage } from '../../data/launch';
import { assetUrl } from '../../assetUrl';
import { SHARE_MESSAGES, messageWithLink, openWhatsApp, PROMO_IMAGES, shareNative, siteUrl } from '../../services/share';

/** Divulgar o jogo: mensagem pronta para o WhatsApp, arte do status e link. */
export function ShareModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'lancamento' | 'mensagens'>('lancamento');
  const [sent, setSent] = useState<string[]>([]);
  const [msgId, setMsgId] = useState(SHARE_MESSAGES[0].id);
  const [notice, setNotice] = useState<string | null>(null);
  const msg = SHARE_MESSAGES.find((m) => m.id === msgId) ?? SHARE_MESSAGES[0];
  const text = messageWithLink(msg);
  const canNative = typeof navigator !== 'undefined' && !!navigator.share;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2400);
    return () => window.clearTimeout(t);
  }, [notice]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Mensagem copiada');
    } catch {
      setNotice('Não deu para copiar — segure no texto e copie');
    }
  };

  const btn =
    'flex items-center justify-center gap-2 px-4 min-h-[48px] text-sm font-extrabold tracking-wide uppercase cursor-pointer ff-chamfer-sm transition-colors';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 pointer-events-auto animate-screen-in"
      role="dialog"
      aria-modal="true"
      aria-label="Divulgar o jogo"
      data-testid="share-modal"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-full w-full max-w-3xl flex-col gap-4 overflow-y-auto border border-amber-400/40 bg-[#110d19] p-4 sm:flex-row sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center text-stone-300 hover:text-white cursor-pointer">
          <X className="h-5 w-5" />
        </button>

        <img src={PROMO_IMAGES.quadrado} alt="Arte do Família Fighter" className="mx-auto w-40 shrink-0 self-start border border-white/10 sm:w-60" />

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <div className="text-xs font-mono-num uppercase tracking-[0.18em] text-amber-300">Divulgar</div>
            <h2 className="text-xl font-extrabold text-white">Chame a família para lutar</h2>
          </div>

          <div className="flex gap-1.5" data-ff-group>
            {(['lancamento', 'mensagens'] as const).map((t) => (
              <button
                key={t}
                type="button"
                data-testid={`share-tab-${t}`}
                onClick={() => setTab(t)}
                className={`flex-1 min-h-[44px] px-3 text-sm font-extrabold uppercase tracking-wider border cursor-pointer ${tab === t ? 'bg-[#25d366] text-stone-950 border-[#25d366]' : 'bg-[#1a1524] text-stone-200 border-white/15'}`}
              >
                {t === 'lancamento' ? 'Lançamento oficial' : 'Mensagens'}
              </button>
            ))}
          </div>

          {tab === 'lancamento' && (
            <div className="flex flex-col gap-2" data-testid="share-launch">
              <p className="text-sm text-stone-300">
                Cada pessoa recebe um convite com o nome dela. Ao tocar no cartão do WhatsApp, o jogo abre direto no convite, com {`o lutador dela`} pronto: é só apertar <b>JOGAR</b>.
              </p>
              <button
                type="button"
                data-testid="share-launch-group"
                onClick={() => {
                  soundEngine.playUi('confirm');
                  openWhatsApp(launchMessage(launchLink(siteUrl())));
                }}
                className={`${btn} bg-[#25d366] text-stone-950 hover:bg-[#3ee07a]`}
              >
                <MessageCircle className="h-5 w-5" /> Convite para o grupo da família
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {LAUNCH_GUESTS.map((g) => {
                  const done = sent.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      data-testid={`share-guest-${g.id}`}
                      onClick={() => {
                        soundEngine.playUi('confirm');
                        openWhatsApp(launchMessage(launchLink(siteUrl(), g), g));
                        setSent((l) => (l.includes(g.id) ? l : [...l, g.id]));
                      }}
                      className={`flex min-h-[52px] items-center gap-2 border px-2 text-left text-sm font-bold cursor-pointer ${done ? 'border-[#25d366]/70 bg-[#0f2a1a]' : 'border-white/15 bg-[#1a1524] hover:bg-[#241d33]'}`}
                    >
                      <img src={assetUrl(`/assets/portraits/${g.id}.webp?v=r2`)} alt="" className="h-10 w-8 object-contain object-top" />
                      <span className="min-w-0 flex-1 truncate">{g.name}</span>
                      <span className={`text-[0.7rem] font-extrabold uppercase ${done ? 'text-[#25d366]' : 'text-stone-400'}`}>{done ? 'Enviado' : 'Enviar'}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-stone-400">Dica: mande antes o vídeo do trailer e depois o convite — a prévia grande do link vira o botão do jogo.</p>
            </div>
          )}

          {tab === 'mensagens' && (<>
          <div className="flex flex-wrap gap-1.5" data-ff-group>
            {SHARE_MESSAGES.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`share-msg-${m.id}`}
                onClick={() => {
                  soundEngine.playUi('hover');
                  setMsgId(m.id);
                }}
                className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${m.id === msgId ? 'bg-amber-400 text-stone-950 border-amber-200' : 'bg-[#1a1524] text-stone-200 border-white/15'}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <pre data-testid="share-text" className="whitespace-pre-wrap break-words border border-white/10 bg-black/40 p-3 font-sans text-sm leading-snug text-stone-100">{text}</pre>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              data-testid="share-whatsapp"
              onClick={() => {
                soundEngine.playUi('confirm');
                openWhatsApp(text);
              }}
              className={`${btn} bg-[#25d366] text-stone-950 hover:bg-[#3ee07a] sm:col-span-2`}
            >
              <MessageCircle className="h-5 w-5" /> Mandar no WhatsApp
            </button>
            {canNative && (
              <button
                type="button"
                data-testid="share-native"
                onClick={async () => {
                  soundEngine.playUi('confirm');
                  if (!(await shareNative(text))) setNotice('Este aparelho não compartilha direto — use o WhatsApp');
                }}
                className={`${btn} bg-[#1a1524] border border-white/20 text-white hover:bg-[#241d33]`}
              >
                <Share2 className="h-4 w-4" /> Com a imagem
              </button>
            )}
            <button type="button" data-testid="share-copy" onClick={copy} className={`${btn} bg-[#1a1524] border border-white/20 text-white hover:bg-[#241d33]`}>
              <Copy className="h-4 w-4" /> Copiar mensagem
            </button>
            <a
              href={PROMO_IMAGES.status}
              download="familia-fighter-status.jpg"
              data-testid="share-status"
              className={`${btn} bg-[#1a1524] border border-white/20 text-white hover:bg-[#241d33]`}
            >
              <Download className="h-4 w-4" /> Imagem do status
            </a>
            <a
              href={PROMO_IMAGES.quadrado}
              download="familia-fighter.jpg"
              className={`${btn} bg-[#1a1524] border border-white/20 text-white hover:bg-[#241d33]`}
            >
              <Download className="h-4 w-4" /> Imagem do grupo
            </a>
          </div>
          </>)}
          <div className="min-h-[1.25rem] text-xs text-stone-400" aria-live="polite">
            {notice ?? `Link do jogo: ${siteUrl()}`}
          </div>
        </div>
      </div>
    </div>
  );
}
