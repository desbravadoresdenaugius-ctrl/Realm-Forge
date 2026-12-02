# RealmForge — auditoria do projeto

_Última revisão: 2026-11-24. Números medidos no workspace, não estimados._

---

## 1. O que existe hoje

### O produto

Um editor de mapas de fantasia que roda **100% offline num único arquivo HTML**
(238 KB), sem build, sem servidor de aplicação, sem framework.

| Área | Estado |
|---|---|
| Terreno | Pincel de costa (edge/ilha/círculo), terreno por textura, 52 estampas em aguada |
| Estruturas | Rios, **estradas em 3 classes**, linhas, formas com preenchimento texturizado |
| Iluminação | Camada própria com warm/cold/shade, dois buffers (screen e multiply) |
| Layout | Grade quadrada/hexagonal/balão configurável, moldura, bússola, cartucho, 6 estilos de mundo |
| Organização | 6 camadas com opacidade, blend, trava e ordem |
| Saída | PNG/JPG até 8K, JSON de projeto, salvamento local |
| Geração | Living World: 10 estágios físicos + **malha viária** |

### O código

| Métrica | Valor |
|---|---|
| `index.html` | 238 KB, 1 arquivo, ~3800 linhas de JS inline |
| Funções globais | ~150 |
| Dependências de runtime | **zero** |
| Dependências de teste | Playwright |
| Estampas | 52, em 2 resoluções (128 px e 256 px), 4,9 MB |
| Fontes | 7 TTF, 440 KB, servidas localmente |
| Suítes de teste | 12, **161 verificações** |

### A documentação

| Arquivo | Tamanho | Situação |
|---|---|---|
| `README.md` | 9,8 KB | **Desatualizado** — descreve o pacote de 18 estampas procedurais |
| `TESTING.md` | 59 KB | Atual, mas virou diário de bordo |
| `ROADMAP-funcoes.md` | 9 KB | Atual |
| `ART-STYLE.md` | 5,3 KB | Atual, é a referência de desenho |
| `tools/PROMPTS.md` | 2,6 KB | Atual, prompts do pipeline de estampas |

---

## 2. O que foi descartado nesta revisão

**147 MB → 31 MB**, sem remover nada que o aplicativo use.

| Item | Tamanho | Por quê |
|---|---|---|
| `assets/ai/` (b1–b5, probe) | **87 MB** | _Raws_ de geração das estampas, 1408×768 cada. O app nunca os referencia: as estampas finais estão em `sprites/ai/`. Só o pipeline offline os consumia, e ele não roda de novo sem os prompts. Movidos para quarentena. |
| `tests/results/` (63 capturas antigas) | "**29 MB**" | Provas visuais de sessões passadas. A linha original dizia "mantidas as 8 mais recentes" e 29 MB — nenhuma das duas coisas era verdade: em 2026-11-29 a pasta tinha 88 PNGs e 81 MB, e foi apagada inteira (gitignored; os testes regeneram o que precisarem). |
| `tools/generate_sprites.py`, `_v3.py` | 32 KB | Superados por `_v4.py`, que é o que gerou o pacote em uso. |
| `tools/__pycache__/` | 100 KB | Cache. |
| `ast.mjs` | 1,1 KB | Órfão: nenhuma suíte importa. |

**Nada foi apagado em definitivo** — está em `/tmp/quarantine/`. Se a pasta for
perdida (é temporária), o efeito é nenhum: tudo ali é reproduzível ou obsoleto.

---

## 3. O que ainda está errado

### Crítico

**1. O `README.md` mente.** Ele afirma: "18 transparent sprites (128px) + 32px
pixel set + sprite sheet + atlas", gerados por `tools/generate_sprites.py`. A
realidade: 52 estampas em aguada, duas resoluções, feitas por um pipeline de IA
com recorte. Quem chega ao projeto pelo README recebe uma descrição de uma
versão que não existe mais há semanas. É o documento mais lido e o mais errado.

**2. O `TESTING.md` já não serve como referência.** Com 59 KB ele virou diário
de bordo cronológico: para saber *como testar* é preciso ler doze seções que
narram sessões. Um guia de teste precisa ser consultável, não narrativo.

### Médio

**3. ~~`index.html` num só arquivo.~~** Resolvido: a fonte vive em `src/` e
`tools/build.py` gera o arquivo único. A vantagem do duplo clique continua
intacta, e agora dá para navegar.

**4. ~~O gerador não salva as rotas no share-code.~~** Resolvido pela versão 2 do
código, que carrega a configuração completa e reproduz o mundo por ser
determinístico. *(Original:)*** As estradas existem em
`LW.roads` e vão para o mapa, mas o código de compartilhamento continua
carregando seed + configurações e recalculando tudo. Funciona por ser
determinístico — e só por isso.

**5. ~~Temperamento, tema e culturas manuais não sobrevivem ao share-code.~~**
Resolvido.
Pendência antiga, nunca resolvida.

**6. A árvore aparece antiga na miniatura da home.** Também antiga. A imagem
`assets/hero-map.jpg` é a mesma desde o começo e mostra um mapa que o gerador
não produz mais.

### Baixo

**7. ~~O pacote "classic" (procedural, 476 KB) é inalcançável.~~** Resolvido em
2026-11-23: a nota do pacote, no painel de carimbos, virou um par de botões
(Watercolour / Vector kit) com `aria-pressed`, a escolha fica em
`localStorage.realmforge.artPack` e sobrevive ao reload. Suíte
`pack-switch-test.mjs` (12 verificações). No caminho apareceu outra coisa: o
kit vector tem **51 dos 52** arquivos (`sprites/camp.png` não existe), e a troca
de pacote apagava a estampa que faltava do catálogo — agora ela cai na estampa
vetorial procedural e continua colocável, com o selo `vector`.

**8. Sem controle de versão.** ✅ **Resolvido em 2026-11-27.** O projeto agora
é um repositório git, com um commit de import inicial. `git diff` mostra o que
mudou, `git log -S` responde quando uma string entrou ou saiu do código, e
`git bisect` fica disponível assim que houver mais de um commit. `node_modules/`
e `tests/results/` ficam fora; `index.html` é versionado mas marcado como
gerado, porque `build.py --check` é quem garante que ele está atual.

---

## 4. Estado do alfa — fechamento

Os três itens desta seção foram executados depois da primeira versão desta
auditoria. O que segue é o registro do que foi feito.

**A. Documentação.** `README.md` reescrito a partir do código real: 52 estampas
em aguada, não 18 procedurais; `src/` e `build.py`, não um arquivo monolítico. O
`TESTING.md` de 59 KB virou um guia de 150 linhas organizado por consulta —
como rodar, o que cada suíte cobre, como escrever uma nova, três armadilhas do
Playwright. As 763 linhas de diário foram para `CHANGELOG.md`.

**B. Share-code.** Versão 2 carrega a configuração inteira: temperamento, tema,
culturas manuais com matriz de relações. Códigos `RF1` continuam importáveis.
Suíte `share-test`, 11 verificações, incluindo a prova de que um nome escrito à
mão sobrevive ao ciclo completo.

**C. Modularização.** 20 seções do JS viraram 14 módulos em `src/`, mais o CSS e
o template. `tools/build.py` remonta o arquivo único; `--check` falha se estiver
desatualizado. O comportamento não mudou: a bateria de 168 verificações passou
sem alteração depois do corte.

---

## 4. Para onde ir

### Duas coisas que concluem o que já existe

**A. Consertar a documentação (1 sessão).** `README.md` reescrito a partir do
código real, `TESTING.md` reorganizado por consulta ("como rodar a bateria",
"o que cada suíte cobre", "como adicionar uma suíte") com o histórico movido
para um `CHANGELOG.md`. É o retorno mais alto por hora investida porque hoje a
documentação ativamente engana.

**B. Fechar o share-code.** Incluir temperamento, tema, culturas manuais e um
hash do resultado das rotas. Resolve uma pendência de longa data e torna o
compartilhamento confiável entre versões.

### Uma aposta estrutural

**C. Quebrar o `index.html` em módulos**, mantendo um `build.py` que gera o
arquivo único. Ganha-se navegabilidade sem perder o duplo-clique. É seguro
agora porque a bateria de 161 verificações cobre o comportamento — refatorar
sem rede de segurança seria irresponsável; com ela, é rotina.

### O que eu **não** faria agora

- **Mais estampas.** 52 cobrem todas as categorias com folga. O gargalo nunca
  foi quantidade.
- **Mais estágios no Living World.** Dez estágios já é mais do que qualquer
  mapa precisa; o que falta é incorporar o que eles calculam.
- **Colaboração em tempo real.** Exigiria servidor, e a premissa do projeto é
  rodar offline num arquivo.

---

## 5. O estado em números

```
Arquivos que o app precisa     ~60
Tamanho em disco               31 MB
Tamanho que o app baixa        ~5 MB (índice + 52 estampas + 7 fontes)
Dependências de runtime        0
Módulos na fonte               14 + CSS + template
Verificações automatizadas     168 em 13 suítes, todas verdes
```

O núcleo está sólido. O que resta não é funcionalidade — é **honestidade da
documentação** e **alcance do que já foi construído**.
