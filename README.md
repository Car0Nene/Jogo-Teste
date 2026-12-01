# Família Fighter 2.5D

Jogo de luta da família, feito no navegador, que roda em PC e no celular (e pode ser instalado como app).

**Jogar:** https://car0nene.github.io/Jogo-Teste/

Nove lutadores da família, cinco arenas, modo história, treino, versus local, online entre dois aparelhos e vozes reais/clonadas de cada um.

## Os lutadores

| Lutador | Quem é | Especial | Sub-especial |
|---|---|---|---|
| Juraci | a vó (mãe do Pedro), dona da padaria | Super Bolo de Cenoura | Chama o Dadá |
| Carlos | marido da Franciely | Gordão / Modo Fé | Combo do Chute |
| Franciely | filha da Paula, esposa do Carlos | Irritada + Fome | Jato de Leite |
| Pedro | marido da Paula, pai da Gabi e do Davi | Monstrão / Aura Verde | Fumaça de Cigarro |
| Paula | esposa do Pedro, mãe da Fran, Gabi e Davi | Super Almoço | Fúria Bar Simone |
| Gabi | filha do Pedro e da Paula | Super L + Brigadeiros | Canto Musical |
| Davi | filho do Pedro e da Paula | Super Gamer | Transformação Roxa |
| Tainara | sobrinha da Paula | Poder do Arroz | Cuidado em Dobro |
| Daniel | marido da Tainara | Modo Natal Praia (+ Doguinho) | Dancinha |

Participações: **Dadá** (marido da Juraci) e o **Doguinho** do Daniel. Juraci, Carlos, Paula e Franciely são batizados na Congregação Cristã no Brasil e podem **orar** na luta (↓ + Provocar, uma vez por round).

Todo par de adversários tem um diálogo próprio, e cada um trata o outro pelo parentesco certo (`prototype-2.5d/src/data/family.ts`).

## Controles

| Ação | Teclado | Controle (Xbox / PlayStation) | Celular |
|---|---|---|---|
| Andar / agachar / pular | W A S D | Analógico ou direcional | Analógico (aparece onde o polegar encosta) |
| Leve / Forte / Especial | J / K / L | A·✕ / X·□ / Y·△ | Leve / Forte / Especial |
| Agarrar | Ç (;) | LB · L1 | Agarrar |
| Defesa | I (ou segurar para trás) | RB · R1 | Defesa |
| Sub-especial | S + L | LT · L2 | ↓+ESP |
| Provocar (batizados: ↓ + Provocar = Oração) | Y | View · Share | Provocar |
| Combo assistido (segurar) | — | RT · R2 | ligado por padrão |
| Pausar | Esc | Start · Options | ⏸ |

Teclas remapeáveis em **Ajustes**. No Versus local, o 2º controle é o Jogador 2.

**Menus sem mouse:** todas as telas funcionam só com o controle ou o teclado. Direcional/analógico ou setas
movem o foco, **A / ✕ / Enter** confirmam, **B / ○ / Esc** voltam e **LB RB / L1 R1 / PgUp PgDn** trocam de aba
nos Ajustes. Os ícones no rodapé mudam sozinhos para o que você está usando (teclado, Xbox ou PlayStation).

**Modos e progressão:**
- **Arcade:** escada de 5 lutas (a Vó Juraci é a chefe; jogando com ela, é o Pedro) e um final próprio para cada lutador.
- **Tutorial:** 11 lições guiadas, com os botões do teclado, controle ou toque.
- **Treino:** dados de frame e desafios de combo por lutador (combos de verdade, conferidos pelo motor).
- **Conquistas:** 20 conquistas, galeria de finais e estatísticas em Extras.

**Online com rollback:** os dois aparelhos rodam a mesma luta e trocam só os comandos; o seu comando
responde na hora e, quando o do outro chega atrasado, o jogo corrige em poucos milissegundos (como nos jogos de
luta profissionais). Uma soma de verificação por segundo confere que as duas lutas continuam iguais e corrige
sozinha se divergirem. Se o outro aparelho estiver com uma versão antiga, a sala usa o modo clássico (quem cria a
sala roda a luta e manda a imagem) — dá para escolher em **Ajustes → Sistema**.

**Progresso salvo:** história, conquistas e desafios ficam no aparelho (com cópia reserva contra corrupção) e,
para quem entra em **Minha conta**, também na nuvem — os dois se somam, nada se perde. Em **Ajustes → Sistema**
dá para ver a versão do jogo, exportar/importar o progresso por um código e copiar o relatório de erros.

## Estrutura do repositório

| Pasta / arquivo | O que é |
|---|---|
| `prototype-2.5d/` | **O jogo** (React + TypeScript + three.js + Vite): motor de luta, IA, menus, online, testes |
| `prototype-2.5d/public/assets/` | sprites, cenários, músicas, vozes e vídeos usados pelo jogo |
| `art-source/` | quadros desenhados de cada lutador e arena (matéria-prima dos atlas) |
| `tools/` | scripts Python que recortam os quadros e montam os atlas (`build_fighter_hd.py` etc.) |
| `supabase/` | esquema e migrações do banco (contas, ranking) |
| `index.html`, `assets/`, `sw.js`, `manifest.webmanifest`, ícones | **site publicado**, gerado pelo workflow (não editar à mão) |
| `supabase-config.js` | URL e chave pública (anon) do Supabase |
| `.github/workflows/` | build, testes em PC/celular e publicação no GitHub Pages |

## Rodar no computador

Requer Node.js 20.19 ou mais novo.

```sh
cd prototype-2.5d
npm ci            # instala exatamente as versões do package-lock
npm run dev       # abre em http://localhost:3000
```

Verificações (as mesmas do CI):

```sh
npm run lint                         # TypeScript
npx playwright install chromium      # uma vez
npm run test:e2e                     # testes em PC e celular (retrato e paisagem)
npm run build                        # site em dist/
```

## Publicação

Cada push na `main` que mexe em `prototype-2.5d/` roda lint, `npm audit`, build e todos os testes. Se tudo passar, o job de publicação copia o build para a raiz da `main` (origem do GitHub Pages) e remove os arquivos da publicação anterior.

## Ferramentas úteis

- **Diagnóstico:** abra o jogo com `?diag=1` ou aperte **F3**: FPS, tempo de quadro, resolução dinâmica, memória de GPU.
- **Atlas dos lutadores:** `python3 tools/build_fighter_hd.py <id>` recorta as folhas de `art-source/<id>-hd/` e gera `public/assets/sprites/<id>-anim-hd.webp` (e a versão `-md` para telas até 1080p e celular).
- **Vozes:** `public/assets/voice/` — elenco, igreja, esforço/dor, áudios reais da família e narrador; todas normalizadas em -16 LUFS e com a legenda exata em `src/data/voiceText.ts`.

## Segurança e privacidade

Veja [SECURITY.md](SECURITY.md). Resumo: nenhuma chave secreta no repositório (só a chave pública do Supabase), fotos e áudios originais da família ficam fora do GitHub, e o CI roda com permissão mínima.
