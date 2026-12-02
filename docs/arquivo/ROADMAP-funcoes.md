# Roadmap

Onde o RealmForge está, o que vem a seguir, e o que foi decidido não fazer.
Última revisão: **2026-11-24**, depois do fechamento do alfa.

Legenda de esforço: **S** (uma sessão) · **M** (duas ou três) · **L** (projeto à parte).

---

## 1. Estado atual

### Editor
`Select · Pan · Land+ · Land− · Brush · Erase · Stamp · Text · River · Road · Line · Shape · Light`
Estradas em três classes · Grid quadrado/hex/balão configurável · 6 camadas com
blend, trava e ordem · Painel em abas Tool/Map/Scene · Desfazer/refazer ·
Salvamento local · **Autosave com recuperação de rascunho** · Export PNG/JPG até
8K · JSON do projeto · Editor de pixel de estampa · Upload de estampa.

### Gerador
11 estágios: placas, altura, erosão, clima, rios, biomas, povos, reinos,
**estradas**, história, **brasões**. Culturas manuais com matriz de relações.
Temas e temperamentos. Share-code v2 com a configuração inteira.

### Qualidade
**15 suítes, 181 verificações.** `index.html` gerado de 15 módulos em `src/`.

---

## 2. O que foi feito desde o levantamento anterior

| Item | Estado |
|---|---|
| Empacotamento — fonte modular + build | **FEITO** |
| Share-code com temperamento, tema e culturas | **FEITO** (v2) |
| Documentação reescrita a partir do código | **FEITO** |
| Estradas no gerador (Dijkstra por terreno) | **FEITO** |
| Autosave com recuperação | **FEITO** |
| Brasões de reino | **FEITO** |

---

## 3. Próximos

### P1 — Religiões e cismas **(M)**

O maior buraco conceitual que resta. Hoje uma cultura produz um reino e um
reino produz uma história de guerras de fronteira. Falta a camada que explica
*por que* as pessoas brigam quando não é por terra.

Proposta: cada cultura recebe 0–2 religiões com nome, tipo (ancestral, solar,
ctônica, marítima, ctônica) e uma atitude perante as outras. A história passa a
gerar **cismas e guerras santas**, e a religião cruza fronteiras — um reino com
duas fés dentro é instável, e a simulação deve mostrar isso.

O mapa ganha um preset de camada: cores por religião em vez de por reino.

### P2 — Províncias **(S/M)**

Subdividir cada reino por Dijkstra a partir de N sementes internas, dar nome a
cada província, e desenhar fronteiras internas tracejadas. É o que transforma
"Reino de Alden" em um país que existe de verdade.

### P3 — Medidor de distância e escala **(S)**

Arrastar com a ferramenta de escala mostra a distância em milhas ou léguas, com
uma escala configurável por mapa, e a barra de escala desenhada na moldura.
Útil para RPG de mesa e barato de fazer.

### P4 — Máscaras por camada **(M)**

O que o Inkarnate 2.0 chamou de *Layer Masks*. Cada camada tem uma máscara que
modula onde ela aparece, permitindo transições orgânicas entre biomas e esconder
segredos atrás de camadas ocultas. Da nossa arquitetura, é a mudança mais
profunda da lista: mexe na composição do `render.js`.

### P5 — Grupos de camadas **(S)**

Camadas dentro de grupos, com opacidade e blend no grupo. Útil em mapas com
"mundo político" e "mundo físico" que se alternam.

### P6 — Copy/paste entre mapas **(S)**

Copiar uma seleção de estampas e colar em outro mapa salvo. Exige um formato de
transferência e um buffer persistente.

### P7 — Importar heightmap **(S)**

O gerador exporta heightmap; importar fecha o ciclo. Desenhe um continente à
mão no editor e rode a simulação (clima, rios, povos, estradas) sobre ele.

### P8 — Pincel de grupo **(M)**

O que o Wonderdraft faz e economiza mais tempo do que parece: pintar um
bosque inteiro arrastando um pincel que espalha árvores com variação, em vez de
colocar estampa por estampa. Aplicável a florestas, montanhas e cidades.

---

## 4. Ideias novas, ainda sem prioridade

Sugestões que surgiram na revisão e que valem discussão.

**Rotas marítimas.** O gerador já sabe onde há portos e qual a distância por
água. Uma malha de rotas marítimas entre portos, com as mesmas classes de
estrada, daria ao mapa a metade que falta — hoje as estradas só cobrem terra.

**Névoa de guerra.** Uma camada com regiões escuras e uma máscara que o mestre
revela durante a campanha. O Azgaar tem; nós temos toda a infraestrutura de
camadas e máscaras para fazer.

**Linha do tempo no mapa.** A história já guarda snapshots por século. Faltaria
um controle que desliza a linha do tempo e mostra as fronteiras mudando no
mapa, não só no painel.

**Nomeação assistida.** Um gerador de nomes com regras fonéticas por cultura
(nós temos isso) conectado a um botão em cada rótulo: "renomear com a fonética
desta cultura". Pequeno, e resolve o bloqueio de escrever nomes.

**Exportação em SVG.** Vetorial, para quem quer editar rótulos em outra
ferramenta. O Wonderdraft e o DungeonFog fazem; nós desenhamos tudo em canvas,
então isso é uma reescrita dos renderizadores, não um extra.

**Presets de mundo.** Salvar a combinação atual (estilo, clima, temperamento,
tema, número de placas) como um preset com nome, e começar um mapa novo a partir
dele. O Azgaar chama de *World Configurator presets*.

**Modo apresentação.** Ampliar o mapa sem a interface, com uma tecla. Uma linha
de CSS e um atalho; barato e agradável de mostrar.

**Camada de notas.** Marcadores com texto que não imprimem no mapa final, para
o mestre anotar "aqui fica o covil" durante o planejamento.

---

## 5. O que decidimos **não** fazer

- **Marketplace / mapas da comunidade** — exige backend, contas e moderação.
  Fora do escopo de um app de arquivo único, e a premissa do projeto é rodar
  offline de um pendrive.
- **Pressão de caneta** — não muda nada num mouse, e o público é teclado e mouse.
- **30 mil assets** — a força do pacote é ser pequeno, coerente e original.
  Volume não é diferencial.
- **Editor de interior/battlemap** — o produto é mapa de mundo. Virar editor de
  masmorra diluiria o foco.
- **Colaboração em tempo real** — mesmo motivo do marketplace: exige servidor.

---

## 6. Ordem sugerida

Se for para escolher três:

1. **Religiões** (P1) — o único buraco conceitual grande que resta.
2. **Províncias** (P2) — barato, e faz o mapa parecer um país.
3. **Escala** (P3) — barato, útil para mesa, completa a moldura.

Depois disso, a decisão é entre **máscaras por camada** (P4, a mudança mais
profunda) e o **pincel de grupo** (P8, o ganho de velocidade mais imediato).
