# O objetivo, e o que ele muda

## O que você disse

> "não necessariamente ter que seguir aquela arte à risca" — o objetivo é ser capaz
> de fazer um hero **apenas com o aplicativo**.

Isto muda o critério de aceite do projeto. Até agora o placar era comparação
pixel a pixel com `assets/reference-map.jpg`, e as etapas E1–E7 foram gastas
puxando números para os da referência. A referência continua útil como **piso de
qualidade** — se o app produz algo pior do que ela, o app está pior — mas deixa
de ser a especificação.

O critério que vale a partir daqui:

1. **Um hero completo sai do app**, do zero, sem editar código e sem ferramenta
   externa.
2. O resultado é **bom o bastante para ser usado como hero** em site, deck ou
   capa.
3. A referência é comparada só onde ela aponta um defeito **percebido** — não
   para fechar todos os números.

## O teste que foi feito (2026-11-23)

Não no editor pelo mouse, mas pelo caminho que o app expõe: `openEditor` →
`generateWorld` → `render` → exportação, que é exatamente o que os botões fazem.

| medida | resultado |
|---|---|
| render 4096×2560 | **731 ms** |
| erros de página | **0** |
| PNG 4096 | 15,9 MB |
| JPG 4096 @ 0,92 | 2,0 MB |
| elementos presentes | moldura, filete, rosa dos ventos, rumos, grade, rótulos, montanhas, florestas, cidades, navios, nome na fita |

**Veredito: sim, o app faz um hero sozinho, hoje.** Não é um esqueleto que
precisa de retoque — é uma folha terminada.

## O que ainda impede dizer "perfeito"

Nada disso é sobre a referência; é sobre o hero como peça de uso:

1. ~~**Os nomes são emprestados.**~~ **FEITO.** Eram seis nomes fixos — dois seeds
   diferentes davam os mesmos seis. Agora são gerados com fonotática própria, a
   partir do mesmo fluxo semeado do mapa, com o título sorteado sem repetição:
   `Principality of Mefivand | Duchy of Glerilm | Kingdom of Serimail | Free
   Cities of Rilath | Realm of Popolm | Isles of Brishovoth`. Travado pela suíte
   `hero` (12 verificações), que também pegou outro defeito: o gerador colocava
   **4** rótulos onde pedia 6.
2. ~~**Não há caminho de um clique.**~~ **FEITO.** `#heroBtn` → `makeHero()` na home:
   sorteia, desenha e exporta 4096×2560 em 4,6–5,0 s (`hero` 14/14). O que resta é
   a **imagem parada** que a home mostra antes do clique (`assets/hero-map.jpg`):
   é um print de um hero, e um print envelhece a cada mudança. Virou **H2** em
   `ORDEM.md`.
3. **A densidade depende do sorteio — adiado de propósito.** O seed que saiu ficou
   bem servido; seeds pobres ficam com metade do mapa vazio. **Decisão sua:** o
   gerador não precisa ser perfeito, porque o usuário pode editar depois — e
   curadoria de seeds por enquanto é demais. Ver `docs/arquivo/PROXIMOS-PASSOS.md`, seção
   "Adiado por decisão sua".

## O que isto cancela

- Perseguir a banda larga do mar (3,42 vs 6,20) **deixa de ser prioridade**. O
  mar do app está bom a olho; a diferença que resta é da referência, não do uso.
- O mesmo para a textura da terra (10,1 vs 16,8) e para o dourado espalhado
  (15,5% vs 18,5%) — a menos que, ao olhar a folha, a falta seja visível.

## O que isto não cancela

- As suítes. Elas travam comportamento, e comportamento não depende da
  referência.
- A honestidade do registro: os números do `docs/arquivo/ETAPA-E.md` continuam valendo como
  história do que foi medido, e a distância que resta fica escrita.
