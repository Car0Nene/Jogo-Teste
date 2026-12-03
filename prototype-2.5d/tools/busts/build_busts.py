#!/usr/bin/env python3
"""Monta a tira de busto de um lutador a partir da grade 2x2 gerada por IA (fundo verde).

Grade: [0] boca fechada  [1] boca meio aberta
       [2] boca aberta   [3] olhos fechados
As 4 células nunca saem 100% iguais. Então: alinha 1..3 sobre a 0 (ECC, só a cabeça), acha onde
mudou (boca/queixo e olhos) e cola SÓ essa região, com borda suave, em cima da célula 0. Assim os
4 quadros ficam idênticos fora da boca/olhos e a troca no jogo não "treme".

Uso: build_busts.py <grade.png> <id> <saida.webp> [tamanho=640]
"""
import sys
import cv2
import numpy as np
from PIL import Image


def key_green(rgb):
    """Fundo verde -> alfa, com remoção do reflexo verde nas bordas."""
    img = rgb.astype(np.float32)
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    greenness = g - np.maximum(r, b)
    alpha = np.clip(1.0 - (greenness - 40) / 70.0, 0, 1)
    # despill: onde sobra verde, puxa o verde para o maior dos outros canais
    spill = np.clip(greenness, 0, None)
    g2 = np.where(spill > 0, np.maximum(r, b) + np.minimum(spill, 0) * 0, g)
    out = np.stack([r, np.minimum(g, g2), b], -1)
    a = cv2.GaussianBlur((alpha * 255).astype(np.uint8), (3, 3), 0)
    return np.clip(out, 0, 255).astype(np.uint8), a


def cells(path):
    im = np.array(Image.open(path).convert('RGB'))
    h, w = im.shape[:2]
    ch, cw = h // 2, w // 2
    return [im[y * ch:(y + 1) * ch, x * cw:(x + 1) * cw] for y in range(2) for x in range(2)]


# pontos do rosto (MediaPipe Face Landmarker, 478 pontos)
STABLE = [33, 133, 362, 263, 1, 6, 168, 10, 234, 454, 127, 356, 98, 327]
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
CHIN = [152, 148, 176, 149, 150, 377, 400, 378, 379, 2, 164, 393, 167, 57, 287, 212, 432]
EYES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246,
        263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
_DET = None


def landmarks(rgb):
    global _DET
    import mediapipe as mp
    from mediapipe.tasks import python as mpt
    from mediapipe.tasks.python import vision
    if _DET is None:
        model = __import__('os').environ.get('FACE_MODEL', '/home/claude/models/face_landmarker.task')
        _DET = vision.FaceLandmarker.create_from_options(
            vision.FaceLandmarkerOptions(base_options=mpt.BaseOptions(model_asset_path=model), num_faces=1))
    r = _DET.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    if not r.face_landmarks:
        raise SystemExit('rosto não encontrado numa das células')
    h, w = rgb.shape[:2]
    return np.array([[p.x * w, p.y * h] for p in r.face_landmarks[0]], np.float32)


def hull_mask(shape, pts, grow, feather):
    m = np.zeros(shape, np.uint8)
    cv2.fillConvexPoly(m, cv2.convexHull(pts.astype(np.int32)), 255)
    if grow > 0:
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
    return cv2.GaussianBlur(m, (0, 0), feather).astype(np.float32) / 255


def main():
    grid, fid, out = sys.argv[1], sys.argv[2], sys.argv[3]
    size = int(sys.argv[4]) if len(sys.argv) > 4 else 640
    cs = cells(grid)
    keyed = [key_green(c) for c in cs]
    # a IA às vezes desenha a linha da grade: limpa uma margem em volta de cada célula
    for _, a in keyed:
        m = max(6, a.shape[0] // 90)
        a[:m] = 0
        a[-m:] = 0
        a[:, :m] = 0
        a[:, -m:] = 0
    base_rgb, base_a = keyed[0]
    h, w = base_a.shape
    lm0 = landmarks(cs[0])
    aligned = [(base_rgb, base_a)]
    lms = [lm0]
    for (rgb, a), raw in zip(keyed[1:], cs[1:]):
        lm = landmarks(raw)
        M, _ = cv2.estimateAffinePartial2D(lm[STABLE], lm0[STABLE], method=cv2.LMEDS)
        aligned.append((cv2.warpAffine(rgb, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE),
                        cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_LINEAR, borderValue=0)))
        lms.append(cv2.transform(lm[None], M)[0])
    face_w = np.linalg.norm(lm0[234] - lm0[454])
    g = max(3, int(face_w * 0.10)) | 1
    # boca: lábios + queixo da célula base e da célula com a boca aberta (o queixo desce)
    mouth_pts = np.vstack([lms[k][LIPS + CHIN] for k in (0, 1, 2)])
    m_mouth = hull_mask(base_a.shape, mouth_pts, g, face_w * 0.035)
    eye_pts_l = np.vstack([lms[k][EYES[:16]] for k in (0, 3)])
    eye_pts_r = np.vstack([lms[k][EYES[16:]] for k in (0, 3)])
    m_eyes = np.maximum(hull_mask(base_a.shape, eye_pts_l, int(face_w * 0.07) | 1, face_w * 0.025),
                        hull_mask(base_a.shape, eye_pts_r, int(face_w * 0.07) | 1, face_w * 0.025))
    ys, xs = np.nonzero(base_a > 128)
    top = ys.min()

    def compose(other, mask):
        orgb, oa = other
        k = mask[..., None]
        rgb = base_rgb * (1 - k) + orgb * k
        a = base_a * (1 - mask) + oa * mask
        return rgb.astype(np.uint8), a.astype(np.uint8)

    frames = [
        (base_rgb, base_a),
        compose(aligned[1], m_mouth),
        compose(aligned[2], m_mouth),
        compose(aligned[3], m_eyes),
    ]
    # recorte comum: do topo da cabeça até o fim da célula, quadrado, centrado no busto
    pad = int(0.04 * h)
    y0 = max(0, top - pad)
    side = h - y0
    cx = int(xs.mean())
    x0 = int(np.clip(cx - side // 2, 0, max(0, w - side)))
    side = min(side, w)
    strip = Image.new('RGBA', (size * 4, size), (0, 0, 0, 0))
    for i, (rgb, a) in enumerate(frames):
        rgba = np.dstack([rgb, a])[y0:y0 + side, x0:x0 + side]
        tile = Image.fromarray(rgba, 'RGBA').resize((size, size), Image.LANCZOS)
        strip.paste(tile, (i * size, 0))
    strip.save(out, 'WEBP', quality=88, method=6)
    # máscaras para conferência
    dbg = np.dstack([m_mouth, m_eyes, np.zeros_like(m_eyes)]) * 255
    Image.fromarray(dbg.astype(np.uint8)).save(out.replace('.webp', '-mask.png'))
    print('ok', fid, out, strip.size)


if __name__ == '__main__':
    main()
