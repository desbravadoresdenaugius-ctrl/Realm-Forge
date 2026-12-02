#!/usr/bin/env python3
"""Perfil da referência: o que dá 'relevo' a ela, medido em escalas.

Diferente de relief_measure.py, aqui a pergunta é de RADIOGRAFIA: em que escala
de detalhe a referência tem variação que não temos. Separa:
  - micro (1-2 px)  -> grão/ruído de papel
  - meso  (4-12 px) -> pincelada, hachura
  - macro (40-200px) -> mancha tonal larga: relevo, sombreamento
"""
import sys, numpy as np
from PIL import Image

def load(p):
    a = np.asarray(Image.open(p).convert('RGB'), np.float32)
    return a, a @ np.array([0.299,0.587,0.114], np.float32)

def blur(x, r):
    """box blur separável com padding de borda e saída do mesmo tamanho."""
    if r < 1: return x
    k = 2*r+1
    # eixo 0
    pad = np.pad(x, ((r, r), (0, 0)), mode='edge')
    c = np.cumsum(pad, axis=0)
    c = np.vstack([np.zeros((1, c.shape[1]), np.float32), c])
    y = (c[k:] - c[:-k]) / k
    # eixo 1
    pad = np.pad(y, ((0, 0), (r, r)), mode='edge')
    c = np.cumsum(pad, axis=1)
    c = np.hstack([np.zeros((c.shape[0], 1), np.float32), c])
    return (c[:, k:] - c[:, :-k]) / k

def bands(lum, mask):
    """Energia da variação em cada escala, só em janelas 100% de terra."""
    out = {}
    prev = lum
    for name, r in [('micro', 1), ('meso', 3), ('medio', 8), ('macro', 24)]:
        sm = blur(lum, r)
        d = np.abs(lum - sm)
        # média só onde há terra em toda a vizinhança
        m = mask.copy()
        out[name] = float(d[m].mean())
        lum = sm
    return out

def water_depth(rgb, lum, mask):
    """A água da referência escurece com a distância da costa?"""
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    blue = (~mask) & (b > g) & (b > r) & (b > 60)
    if blue.sum() < 5000: return None
    return float(np.std(lum[blue]))

def land_tonal_range(rgb, lum, mask):
    """Amplitude tonal da terra: p05 e p95. Referência pintada tem cauda larga."""
    v = lum[mask]
    return float(np.percentile(v,5)), float(np.percentile(v,95)), float(np.percentile(v,95)-np.percentile(v,5))

for p in sys.argv[1:]:
    rgb, lum = load(p)
    m = (rgb[...,1] > rgb[...,2] + 8) & (lum > 60)
    print(f'\n=== {p}  (terra {100*m.mean():.0f}%) ===')
    for k, v in bands(lum, m).items():
        print(f'  {k:7} {v:7.2f}')
    lo, hi, rng = land_tonal_range(rgb, lum, m)
    print(f'  terra p05-p95: {lo:.0f} - {hi:.0f}  (amplitude {rng:.0f})')
    wd = water_depth(rgb, lum, m)
    print(f'  água sd: {wd:.2f}' if wd else '  água: n/d')
