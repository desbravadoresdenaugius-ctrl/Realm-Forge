#!/usr/bin/env python3
"""Compara o mapa gerado com a hero nas métricas de profundidade.

Quatro medidas, cada uma escolhida por ser a que separa "chapado" de "com
relevo" — e por poder ser tirada das duas imagens do mesmo jeito:

  1. relevo      — sd da luminância em janelas de 80 px SOBRE TERRA. Textura de
                   grão não entra (janela grande); o que entra é mancha tonal
                   larga, que é o que o olho lê como relevo.
  2. gradiente   — sd das diferenças de luminância entre vizinhos de 24 px na
                   terra: quanto o relevo muda numa escala média.
  3. costa       — luminância média numa faixa de 1-4 px FORA da terra, contra
                   a água 30-40 px adiante. Terra sobre o mar tem sombra de
                   contato; silhueta recortada não tem.
  4. vinheta     — luminância nos cantos contra o centro, em terra/água.

Uso: python3 tools/relief_measure.py [img_a] [img_b]
"""
import sys, numpy as np
from PIL import Image

def load(p):
    im = Image.open(p).convert('RGB')
    a = np.asarray(im, dtype=np.float32)
    return a, a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)

def land_mask(rgb):
    """Terra = matiz verde/amarelo e mais clara que a água (que é azul-escura)."""
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    lum = rgb @ np.array([0.299,0.587,0.114], np.float32)
    return (g > b + 8) & (lum > 60)

def box_sd(lum, mask, win=80, step=20):
    """sd espacial da média local: mede mancha tonal, não grão."""
    h, w = lum.shape
    means = []
    half = win//2
    for y in range(half, h-half, step):
        for x in range(half, w-half, step):
            m = mask[y-half:y+half, x-half:x+half]
            if m.mean() < 0.98:      # só janelas inteiramente de terra
                continue
            means.append(lum[y-half:y+half, x-half:x+half].mean())
    if len(means) < 12:
        return None, 0
    return float(np.std(means)), len(means)

def relief_change(lum, mask, d=24, step=8):
    """sd do gradiente de larga escala na terra: quanto o tom muda em 24 px."""
    vals = []
    h, w = lum.shape
    for y in range(d, h-d, step):
        for x in range(d, w-d, step):
            if not (mask[y,x] and mask[y,x+d] and mask[y,x-d] and mask[y+d,x] and mask[y-d,x]):
                continue
            gx = float(lum[y, x+d] - lum[y, x-d])
            gy = float(lum[y+d, x] - lum[y-d, x])
            vals.append((gx*gx + gy*gy) ** 0.5)
    if len(vals) < 50:
        return None
    return float(np.std(vals))

def coast_shadow(rgb, lum, mask, depth=(1,4), far=(30,40)):
    """Luminância da água logo ao lado da costa contra a água mais adiante.

    Para cada coluna em que a terra termina, olha à direita. A diferença média
    entre a faixa colada na costa e a faixa de 30-40 px adiante é a sombra de
    contato: positiva e grande quando a terra projeta sombra no mar.
    """
    h, w = lum.shape
    near, far_, n = [], [], 0
    for y in range(30, h-30, 4):
        row = mask[y]
        # transições terra->água da esquerda para a direita
        for x in range(30, w-60, 2):
            if not (row[x] and not row[x+1]):
                continue
            # só vale se continuar água até 40 px e a faixa não pegar terra
            seg = row[x+depth[0]:x+far[1]]
            if len(seg) == 0 or seg.any():
                continue
            near.append(lum[y, x+depth[0]:x+depth[1]].mean())
            far_.append(lum[y, x+far_[0] if False else x+far[0]:x+far[1]].mean())
            n += 1
    if n < 30:
        return None, 0
    return float(np.mean(near) - np.mean(far_)), n

def water_gradient(rgb, lum, mask):
    """Como a água escurece ao se afastar da costa: sd da luminância da água."""
    wat = ~mask
    # só água de verdade (azul), não moldura
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    blue = wat & (b > g) & (b > r)
    if blue.sum() < 5000:
        return None
    return float(np.std(lum[blue])), int(blue.sum())

def vignette(lum, rgb, mask):
    """Centro contra os quatro cantos, só em pixels de mapa (fora a moldura)."""
    h, w = lum.shape
    ch, cw = h//8, w//8
    centre = lum[ch*3:ch*5, cw*3:cw*5].mean()
    corner = []
    for ys, xs in [(slice(h//16, h//16+ch), slice(w//16, w//16+cw)),
                   (slice(h//16, h//16+ch), slice(w-cw-w//16, w-w//16)),
                   (slice(h-h//16-ch, h-h//16), slice(w//16, w//16+cw)),
                   (slice(h-h//16-ch, h-h//16), slice(w-cw-w//16, w-w//16))]:
        corner.append(lum[ys, xs].mean())
    return float(centre - np.mean(corner))

def report(path):
    rgb, lum = load(path)
    mask = land_mask(rgb)
    out = {'img': path, 'land%': round(100*float(mask.mean()), 1)}
    out['relevo'], out['relevo_n'] = box_sd(lum, mask)
    out['gradiente'] = relief_change(lum, mask)
    out['costa'], out['costa_n'] = coast_shadow(rgb, lum, mask)
    wg = water_gradient(rgb, lum, mask)
    out['agua_sd'], out['agua_n'] = wg if wg else (None, 0)
    out['vinheta'] = vignette(lum, rgb, mask)
    return out

if __name__ == '__main__':
    paths = sys.argv[1:] or ['assets/hero-map.jpg', 'tests/results/atual.png']
    rows = [report(p) for p in paths]
    keys = ['land%', 'relevo', 'gradiente', 'costa', 'agua_sd', 'vinheta']
    names = ['terra %', 'relevo (sd janela 80)', 'gradiente 24 px',
             'sombra de costa', 'água sd', 'vinheta']
    w = max(len(r['img']) for r in rows)
    print(f"{'métrica':22} " + ' '.join(f'{r["img"].split("/")[-1]:>16}' for r in rows))
    print('-' * (22 + 17*len(rows)))
    for k, n in zip(keys, names):
        cells = []
        for r in rows:
            v = r.get(k)
            cells.append(f'{v:>16.2f}' if isinstance(v, (int, float)) else f'{"—":>16}')
        print(f'{n:22} ' + ' '.join(cells))
