"""Plano de produção das reações desenhadas das FAMILIALITIES (modo completo cheio).

Cada perdedor ganha, para cada vencedor, 2 linhas de 4 quadros:
  A = o golpe chegando/acontecendo     B = o estado final
São 26 linhas por perdedor, em folhas 4 x 3 (3 linhas cada): 9 folhas por perdedor, 117 no total.
A ordem das linhas segue ORDER: folha 1 = juraci A, juraci B, carlos A; folha 2 = carlos B, pedro A, pedro B…
Assim, gerar a folha N de todos os 13 perdedores completa 1,5 FAMILIALITY.

Os objetos da cena (bolo, caixas de pizza, leite, chupeta, móbile…) são do motor 3D: o desenho mostra só
o corpo, o rosto e a roupa do perdedor (sujo, molhado, careca…).

Uso:  python3 tools/famil_react_plan.py <perdedor> <folha>   → imprime o prompt da folha
      python3 tools/famil_react_plan.py --status              → o que já foi gerado
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORDER = ['juraci', 'carlos', 'pedro', 'paula', 'franciely', 'daniel', 'tainara', 'vinicius', 'dada', 'mateus', 'alana', 'gabi', 'davi']
FIGHTERS = ORDER  # os mesmos 13 também perdem (inclusive o espelho)
SHEETS_PER_LOSER = 9

ROWS = {
    'juraci': (
        'looking up in horror at something huge falling from the sky, then raising both arms over the head to shield, '
        'crouching down, bracing to be squashed',
        'standing covered head to toe in thick chocolate frosting and colorful sprinkles, dazed, wiping frosting off the '
        'eyes, licking a finger, chocolate dripping',
    ),
    'carlos': (
        'panicking and trapped with arms pinned stiff to the sides, looking up in fear at something heavy coming down from above, '
        'shouting, sweating (empty hands, no boxes or objects drawn)',
        'squashed and exhausted, knees buckling under a heavy weight on the shoulders, cheeks puffed, dizzy spiral eyes, tongue out',
    ),
    'pedro': (
        'recoiling in disgust as a splash of green goo hits, covering the face with the arms, gagging, dripping with green goo',
        'slipped and fallen flat on the back on the floor, legs up in the air, covered in green goo, disgusted face',
    ),
    'paula': (
        'wearing a kitchen apron, making frantic dish-scrubbing motions with both empty hands at waist height, exhausted and sweaty, messy hair',
        'knocked out lying flat on the back on the floor wearing a kitchen apron, a big bump on the head, dizzy spiral eyes',
    ),
    'franciely': (
        'back in the normal outfit (no apron), hit by a huge cartoon wave of milk, drenched with clothes and hair dripping wet, sliding backwards with arms flailing, cheeks puffed in surprise',
        'sitting on the floor drenched and dripping wet with milk, funny milk mustache, wringing out the wet hair, dazed and grumpy',
    ),
    'daniel': (
        'leaning forward fighting a hurricane-force wind, hair and clothes blown straight back, cheeks flapping, eyes squinted',
        'blown away tumbling in mid-air, limbs flailing in all directions, screaming, spinning poses',
    ),
    'tainara': (
        'pelted by a rain of white rice grains, swatting with the arms, spitting rice, rice grains in the hair, annoyed',
        'standing stiff with cheeks stuffed with rice, white rice grains all over the head and shoulders, grumpy pout',
    ),
    'vinicius': (
        'wearing a red and white striped barber cape tied at the neck, terrified wide eyes, clutching the cape while the hair '
        'is buzzed off, tufts of hair falling',
        'now completely bald with a shiny head, still wearing the red and white striped barber cape, touching the bald head '
        'in shock, comic crying tears',
    ),
    'dada': (
        'back to normal with the normal hair and outfit of the reference (no cape, not bald), slipping on a soapy floor, arms windmilling, one leg up, eyes wide in panic, soap bubbles around',
        'normal hair and outfit of the reference (no cape, not bald), sliding on the back across a soapy floor, covered in soap foam and bubbles, arms and legs up, dizzy silly smile',
    ),
    'mateus': (
        'getting very sleepy, eyelids drooping, nodding off, swaying, rubbing one eye',
        'fast asleep lying curled up on the floor on one side, hugging themself, peaceful smile, a snot bubble at the nose',
    ),
    'alana': (
        'looking up in panic at something huge falling from the sky, mouth wide open, arms raised',
        'sitting dazed with colorful cartoon stickers stuck all over the body and face, wearing a frilly pink baby bonnet, confused',
    ),
    'gabi': (
        'back to the normal look of the reference (no bonnet, no stickers), forced to dance nonstop with funny disco moves: pointing up, hip shake, arms waving, sweating and tired but unable to stop',
        'normal look of the reference (no bonnet, no stickers), collapsed exhausted lying on the back on the floor, tongue out panting, sweat drops, limp arms',
    ),
    'davi': (
        'frozen in shock as if glitching, wide eyes, stiff arms, staring straight ahead',
        'classic retro video-game defeat pose: jumping up with both arms raised straight up, mouth wide open, eyes shut',
    ),
}


# regra extra por personagem (identidade que o modelo às vezes esquece)
NOTE = {
    'mateus': 'The baby stays inside the same red and yellow baby walker as in the reference in every standing or '
              'sitting frame (only out of it when lying on the floor).',
}


def rows_of_sheet(n):
    """[(vencedor, 'a'|'b'), ...] das linhas da folha n (1..9)."""
    out = []
    for r in range((n - 1) * 3, n * 3):
        if r < len(ORDER) * 2:
            out.append((ORDER[r // 2], 'ab'[r % 2]))
    return out


def prompt(loser, n):
    rows = rows_of_sheet(n)
    lines = [
        'Using the sprite sheet in the reference image as the exact template for the character identity, face, outfit, '
        'body proportions, semi-realistic 2.5D HD art style and scale: create a NEW sprite sheet of the SAME character '
        f'with the SAME grid of {len(rows)} rows x 4 columns, every frame a full-body pose (comedic cartoon slapstick, '
        'expressive face), frames clearly separated with empty space, flat pure chroma green background (#00FF00), no '
        'text, no letters, no shadows on the background, no extra characters, no objects or props of any kind (the game adds them). All frames '
        'face right like the reference.'
    ]
    if loser in NOTE:
        lines.append(NOTE[loser])
    for i, (winner, ph) in enumerate(rows, 1):
        lines.append(f'Row {i} (4 frames, one continuous action): {ROWS[winner][0 if ph == "a" else 1]}.')
    return ' '.join(lines)


def sheet_path(loser, n):
    return ROOT / 'art-source' / 'famil-react' / loser / f'folha-{n}.jpg'


def status():
    done = 0
    for loser in FIGHTERS:
        have = [n for n in range(1, SHEETS_PER_LOSER + 1) if sheet_path(loser, n).exists()]
        done += len(have)
        print(f'{loser:10s} {"".join("#" if n in have else "." for n in range(1, SHEETS_PER_LOSER + 1))}')
    print(f'{done}/{len(FIGHTERS) * SHEETS_PER_LOSER} folhas')


if __name__ == '__main__':
    if sys.argv[1:] == ['--status']:
        status()
    else:
        print(prompt(sys.argv[1], int(sys.argv[2])))
