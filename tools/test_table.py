#!/usr/bin/env python3
"""Generate the suite table in TESTING.md.

Why this exists: the table was written by hand, and by the time anyone looked it
listed 21 of 24 suites, had `doors (34)` against a real 35, and told the reader
to run a battery of 22 names. A number in a document that nobody recomputes is a
number that becomes a lie on schedule.

So the counts are measured, not remembered:

    python3 tools/test_table.py           run every suite and rewrite the table
    python3 tools/test_table.py --keep    use the last numbers already in the
                                          table, for a docs-only edit that should
                                          not depend on the server being up

A suite's count is read from its own last summary line — `N/M ... checks passed`
— because that line is the suite's own statement about itself. The descriptions
come from a dict here, and a suite with no description is a red flag the script
prints instead of silently skipping: a new suite has to be named, not numbered.

The app must be served (python3 -m http.server 8001) for the run mode.
"""
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TESTS = ROOT / 'tests'
DOC = ROOT / 'TESTING.md'
BEGIN = '<!-- BEGIN GENERATED: tools/test_table.py -->'
END = '<!-- END GENERATED -->'

# What each suite is for, in the order the table lists them. Alphabetical by the
# file name is how they run; grouping by subject is how a person reads. Keep the
# wording about behaviour — "a plate finishing does not erase the map" survives a
# refactor, "calls thumbFromPayload" does not.
DESC = {
    'a11y': 'Nome acessível nas três telas, foco visível, contraste AA em todo texto visível, atalhos com teclas reais',
    'autosave': 'Rascunho gravado, oferecido, restaurado e descartado',
    'bands': 'Bandas de profundidade, ordem de desenho, histórico, teclado, caixa de seleção',
    'browser': 'Fluxo completo: abrir, Randomize, estilo, camadas, texto, salvar',
    'catalog': 'Busca, filtro por categoria, contagem, colocação no mapa',
    'cartography': 'A folha de papel, o filete, a rosa dos ventos dourada, os rumos e a dobra do envelhecimento — medidos contra a referência e por diferença contra a folha lisa',
    'frame': 'E4b: a moldura é opcional (padrão: nenhuma), com quatro modelos que não colapsam entre si, a rosa move/redimensiona/roda, o rótulo se reescreve',
    'home-load': 'A home não baixa arte que não vai desenhar: nenhuma requisição de sprite antes do evento load, o hero decodificado, as seis placas desenhadas — e o editor recebe as 52 artes quando abre',
    'hero': 'O objetivo: um hero sai do app sozinho — 4096 px sem erro e em menos de 4 s, nome próprio, rótulos sorteados por mapa (nada da lista fixa antiga), mesmo seed = mesmo mapa',
    'texture': 'E7: o mar tem a textura da referência medida por banda (fino, médio, largo), a máscara do grão é neutra e a textura não vira sujeira',
    'tools-audit': 'As 14 ferramentas: cada uma abre o proprio painel, com controle, nome e dica — e nao o painel de outra; opacidade/mesclagem/filtro por camada existem e a opacidade muda a camada; os filtros de estampa filtram e o vazio avisa',
    'stamp-place': 'Colocacao de carimbo no padrao do Inkarnate: um clique = uma estampa, Place: many arrasta uma fileira num gesto e num unico passo de desfazer, e cada estampa cai num angulo proprio (tilt desligavel)',
    'context-menu': 'Botao direito no mapa abre os verbos do objeto sob o cursor: so o que aquele objeto tem, as acoes fazem o que dizem e empurram historico, e fecha com Escape ou clique fora',
    'object-panel': 'Inventário unificado de estampas, rótulos e estradas/rios; filtro por tipo, busca, seleção por clique e teclado; acompanha as mudanças do mapa',
    'object-lock': 'INK6: trava e nome por estampa — a travada responde so Select e Unlock, nao pode ser pega, arrastada nem apagada (sozinha ou em multi), e o L ou o menu a soltam',
    'object-id': 'H1: toda estampa tem id próprio — ele sobrevive a reordenar, duplicar e salvar, e o menu de contexto age no objeto sob o cursor mesmo depois de um Send to back',
    'onda2-canvas-ux': 'Onda 2: histórico incremental com cache de camadas de pixel, prévia fantasma de estampa no overlay, gizmo direto de escala/rotação no canvas e Modo Apresentação (Zen) com F/Esc',
    'onda3-ruler-heightmap': 'Onda 3 (parte 1): régua interativa de distância e tempo de viagem (P3), importação de mapa de altura em escala de cinza com relevo 3D (P7) e exportação estilizada PNG de Povos/Reinos no Living World',
    'tone': 'E6: a folha tem a faixa tonal da referência, o mar e a terra na luminância medida, e o relevo centrado',
    'contradiction': 'Duas funções que deveriam concordar e não concordam (luz/sombra, rio/água, pan/ferramenta)',
    'doors': 'Cada botão e cartão da home; Escape fecha modal; o autoteste detecta falha de verdade',
    'export': 'Tamanhos de saída e proporções de mapa',
    'fonts': 'As seis fontes carregam; filtros de camada aplicam',
    'grid-light': 'Grades (quadrada, hex, balão), perfil de alfa da borda, camada de luz',
    'heraldry': 'Brasões gerados, determinísticos, distintos por reino',
    'lang': 'Home, Living World e editor em PT-BR; entradas por Draw a hero e Open in Editor; seletor troca/persiste sem perder o mapa; conteúdo, toasts, tooltips e créditos seguem o idioma sem alterar a mesma seed',
    'labels': 'O que os rótulos do mapa gerado pousam em cima: nenhum em cima de estampa, nenhum par com caixa sobreposta, nenhum fora da folha — medidos no negrito em que o renderizador desenha (16 seeds), e o mapa ainda nasce com nome (média 5,3)',
    'layers': 'Ordem, opacidade, mesclagem, trava bloqueia desenho, renomear',
    'living-world': 'Os 11 estágios, estradas, share-code, exportar mapa, brasões, mar na margem',
    'lw-cancel': 'Sair do Living World no meio da geração cancela; um mundo cancelado não é exportável',
    'pack-switch': 'O pacote de arte único fica coerente, persiste e não expõe Vector Kit; o catálogo completo carrega sem botões removidos',
    'pack-visual': 'Conferência visual do pacote de estampas',
    'panel': 'O painel mostra só a ferramenta ativa; Scale move a estampa escolhida',
    'plates': 'A home não trava ao desenhar as placas; uma placa tardia não apaga o mapa em edição; e cada card abre o mapa que mostra, no estilo que promete, com nome',
    'responsive': 'Oito tamanhos de 360×640 a 1440×900, gavetas, toque (carimbo, pan, pinch), desktop intacto',
    'road': 'As três classes de estrada e o tremor',
    'scale-json-polish': 'Barra de escala cartográfica (P3), ida e volta de Save/Load JSON com moldura e escala, Reset zoom real, gaveta mobile de ações do Living World e localização PT-BR restante',
    'shape': 'Linhas com traço, polígonos com preenchimento texturizado',
    'sealife': 'Navios no mar e portos na costa: 0 em terra, 0 fora da costa, Living World completa em 5 seeds',
    'share': 'O código leva e traz a configuração inteira',
    'sprite': 'As 52 estampas carregam, têm duas resoluções, o autoteste passa',
    'stamp-scale': 'Estampa pequena nítida; o renderizador escolhe o arquivo certo por tamanho',
    'terrain-color': 'A cor livre do pincel: grão, paleta intacta, save/load, placa em segundo plano',
    'voice': 'Seis degraus tipográficos, uma voz só, erros que dizem como sair',
}

SUMMARY = re.compile(r'(\d+)/(\d+)\s+[^\n]*?(?:checks?|visual checks?)\s+passed')


def suites():
    return sorted(p.name[:-len('-test.mjs')] for p in TESTS.glob('*-test.mjs'))


def run_suite(name):
    """Run one suite and read its own summary line. Returns (passed, total) or None."""
    proc = subprocess.run(
        ['node', str(TESTS / f'{name}-test.mjs')],
        cwd=ROOT, capture_output=True, text=True, timeout=900,
    )
    out = proc.stdout + proc.stderr
    for line in out.splitlines():
        if 'DOORS_FAILLOG' in line:
            print('test_table: ' + line, flush=True)
    m = None
    for m in SUMMARY.finditer(out):
        pass
    if not m:
        # Nao devolva None calado: sem a linha de resumo o numero nao existe, e
        # o teste mais util e o que mostra a ultima linha que o suite imprimiu.
        tail = [ln for ln in out.splitlines() if ln.strip()][-3:]
        raise RuntimeError(f'{name}: nenhuma linha de resumo no formato '
                           f'N/M ... checks passed; fim da saida: {tail}')
    return (int(m.group(1)), int(m.group(2)))


def existing_counts(text):
    """Parse the counts already in the table, for --keep."""
    counts = {}
    # A tabela escreve `| `a11y-test.mjs` | 27 |`; a chave e o nome sem o sufixo.
    for m in re.finditer(r'\| `([a-z0-9-]+)(?:-test\.mjs)?` \| (\d+) \|', text):
        counts[m.group(1)] = int(m.group(2))
    return counts


def table(counts):
    names = suites()
    missing = [n for n in names if n not in DESC]
    if missing:
        sys.exit('test_table: no description for: ' + ', '.join(missing)
                 + '\n  Add one to DESC in tools/test_table.py — a new suite gets a name, not a number.')
    lines = [
        '| Suíte | Verifica | Cobre |',
        '|---|---|---|',
    ]
    total = 0
    for n in names:
        c = counts.get(n)
        cell = str(c) if c is not None else '?'
        total += c or 0
        lines.append(f'| `{n}-test.mjs` | {cell} | {DESC[n]} |')
    lines.append('')
    known = all(counts.get(n) is not None for n in names)
    if known:
        lines.append(f'**Total: {total} verificações em {len(names)} suítes.** Todas passando.')
        # D13 note, rewritten on 2026-11-23. The old note told the reader that
        # a failure in these three was probably load, and to run it alone before
        # calling it a regression. That advice was wrong about `panel`: its
        # one-in-ten failure was a real bug — the click handler and the context
        # menu had two different rules for where a label begins and ends, and
        # the intermittent failure was those two rules disagreeing. Telling
        # people to re-run until green would have buried it for good. A note
        # that predicts a flake is a note that teaches the reader to ignore red.
        lines.append('')
        lines.append('> Uma falha aqui merece uma investigação, não um segundo '
                     '`run`. Em 2026-11-23 a falha intermitente de `panel` (1 em '
                     '10) tinha causa real: o clique e o menu de contexto tinham '
                     'duas regras diferentes para a caixa de um rótulo. `plates` e '
                     '`doors` continuam sensíveis a carga, mas "rode de novo até '
                     'passar" é como um bug fica enterrado.')
    else:
        lines.append(f'**{len(names)} suítes.** Contagens ausentes: '
                     + ', '.join(n for n in names if counts.get(n) is None)
                     + '. Rode `python3 tools/test_table.py` com o servidor no ar.')
    return '\n'.join(lines)


def main():
    keep = '--keep' in sys.argv
    text = DOC.read_text()
    if BEGIN not in text or END not in text:
        sys.exit('test_table: markers not found in TESTING.md')
    if keep:
        counts = existing_counts(text)
        stale = [n for n in suites() if n not in counts]
        if stale:
            sys.exit('test_table --keep: no counts for ' + ', '.join(stale)
                     + ' — run without --keep once, with the server up.')
    else:
        counts = {}
        bad = []
        done = 0
        for n in suites():
            r = run_suite(n)
            if r is None:
                sys.exit(f'test_table: {n} printed no summary line; nothing written')
            done += 1
            # Uma rodada completa leva ~15 min; sem eco por suite o stdout fica
            # bufferizado e parece travado no primeiro nome.
            print(f'  {n:16} {r[0]}/{r[1]}  ({done}/{len(suites())})', flush=True)
            counts[n] = r[0]
            ok = r[0] == r[1]
            if not ok:
                print(f'  ^^ {n} FAILING', flush=True)
                bad.append(n)
        # Roda TODA suite antes de decidir: as que ficam vermelhas sob carga
        # (plates, doors, panel) sao flake de timing, e parar na primeira escondia
        # quantas eram — a rodada completa e o que separa um flake de uma
        # regressao. Se houver qualquer vermelho, nada e escrito: a tabela
        # documenta o que passa, nunca o que falhou.
        if bad:
            sys.exit(f'test_table: not green: {", ".join(bad)}; the table would '
                     'document a failure. Fix it first.')
    block = '\n'.join([BEGIN, table(counts), END])
    start = text.index(BEGIN)
    end = text.index(END) + len(END)
    DOC.write_text(text[:start] + block + text[end:])
    print('test_table: TESTING.md updated')


if __name__ == '__main__':
    main()
