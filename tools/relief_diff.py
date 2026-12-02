#!/usr/bin/env python3
"""Onde as duas imagens divergem, e em que direção."""
import numpy as np
from PIL import Image
import sys

a = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32)
b = np.asarray(Image.open(sys.argv[2]).convert('RGB'), np.float32)
if a.shape != b.shape:
    b = np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((a.shape[1], a.shape[0])), np.float32)
d = a - b
lum = d @ np.array([0.299,0.587,0.114], np.float32)
print(f'diferença absoluta média: {np.abs(lum).mean():.2f}')
print(f'diferença COM sinal média: {lum.mean():+.2f}  (+ = hero mais clara)')
# mapa de calor grosseiro: blocos de 100x100
h, w = lum.shape
bs = 100
print('\nblocos 100px, valor = média (hero - atual), + = hero mais clara')
for y in range(0, h-bs+1, bs):
    row = ''
    for x in range(0, w-bs+1, bs):
        v = lum[y:y+bs, x:x+bs].mean()
        ch = ' .:-=+*#%@'[min(9, int(abs(v)/4))]
        if v < 0: ch = ch.lower() if ch != ' ' else ' '
        row += f'{v:+6.1f}'
    print(row)
# por canal, nas regiões onde a diferença é grande
big = np.abs(lum) > 8
print(f'\npixels com |dif| > 8: {100*big.mean():.1f}%')
print('nesses pixels, hero - atual por canal:',
      [round(float(d[...,i][big].mean()),1) for i in range(3)])
