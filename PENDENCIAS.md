# Pendências — RealmForge

> Lista enxuta e acionável. Histórico detalhado de novembro/2026 arquivado em [`docs/arquivo/PENDENCIAS-2026-11.md`](docs/arquivo/PENDENCIAS-2026-11.md).
> **Esforço:** P ≤ 1 h · M ≤ meio dia · G > 1 dia.

---

## 1. Em aberto — Próximos passos

| ID | Item | O que falta | Esforço | Prioridade |
|---|---|---|---|---|
| **FB3b** | Estilo de nomes + travar nome | Seletor de estilo de nomes no Living World e opção de travar um nome para não perder ao regenerar | M | Média |
| **UX1** | Seletor de cores para Preset de Estilo | UI visual de paleta customizada no editor (hoje só via JSON de preset) | M | Baixa |

---

## 2. Roadmap futuro (sem data)

| ID | Item | Resumo | Esforço |
|---|---|---|---|
| **R1** | Religiões & mitos (Living World) | Camada de credos, santuários e difusão cultural | G |
| **R2** | Províncias / subdivisões | Divisão interna de reinos no Living World | G |
| **R3** | Formatos externos de mapa | Importar projetos de outros geradores (ex.: Azgaar) | G |
| **R4** | Proxy de IA opcional (FB6 Opção B) | Worker próprio só se houver demanda sem chave do usuário | M |

---

## 3. Concluídos recentemente (Dez/2026)

- **Docs enxutos:** `CHANGELOG.md` em ordem mais recente no topo e `PENDENCIAS.md` focado no que está aberto (novembro/2026 arquivado em `docs/arquivo/`).
- **PK1 (`pack-switch` 12/12):** `buildSpriteGrid()` agora mantém estampas com fallback vetorial (`png:camp`, `png:city`) renderizando miniatura vetorial; suíte adicionada à CI.
- **FB2b (`no-english-pt` 4/4):** modal de Ajuda traduzido via `data-i18n` e nova suíte automática na CI varrendo Home, Ajuda, Editor e Living World em `?lang=pt`.
- **FB6b (chips removíveis):** clicar em qualquer chip de *Descrever seu mundo* remove apenas aquela característica e limpa o parâmetro correspondente.

- **FB1 (Rosa dos ventos):** sliders X/Y, botão *Mover no mapa* (qualquer ferramenta), cursor de mão no anel e checkbox *Posição livre (fora da moldura)*.
- **FB2 (Idiomas):** traduzidas as 10 etapas do Living World, palavras de tema (`PT_THEME_WORDS`) e modal de Ajuda.
- **FB3 (Nomes — etapa 1):** corrigida repetição de radical/eco em `ptName()` e sílabas repetidas em `lwRandName()`, assinatura fonética por cultura em PT (`PT_CULTURES`) e explicação do critério na Ajuda.
- **FB4 (Abas da home):** só *Ajuda* no topo; removidos links e seção técnica de desenvolvedor da visão do usuário.
- **FB5 (Continentes):** rótulo *Placas tectônicas*, contagem *Continentes: N* no resumo e seletor *Continentes alvo* (`Automático` ou `1–6`).
- **FB6 v1 (Descrever seu mundo):** painel no Living World com parser offline PT/EN, máscaras de forma (C, anel, gêmeos, arquipélago, continente), relevo/clima direcional, chips e **Opção A** (chave gratuita opcional Gemini / Groq / OpenRouter em `localStorage` com fallback offline).
- **FB7 (Abrir mapa externo):** na aba Cena, camada de **Decalque** (opacidade, fora da exportação por padrão) + **Extrair terra** (limiar, inverter, Undo).
- **Lagos do Living World:** removidos lagos menores que 9 células.
- **Onda 3 (parte 2) + CI/Pages:** pacotes de estampas customizadas, presets de estilo, rótulos sem sobreposição em ilhas pequenas, build determinístico de fontes e GitHub Actions/Pages.

---

## 4. Descartados definitivamente (não voltam para a lista)

- **Grade de Bolhas ("Bubble")** — removida.
- **Botão "Desenhar Herói"** na home — removido.
- **Mapa de Altura** (Importar/Exportar Heightmap) — descartado a pedido do usuário; não precisa ser mencionado novamente salvo se o código inativo gerar algum bug.
