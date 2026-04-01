# AGENTS

## Leitura Inicial

Leia nesta ordem antes de mexer no projeto:

1. `AGENTS.md`
2. `.codex/global-context.md`
3. `.codex/rulebook.md`
4. `index.html`
5. `src/main.ts`
6. `src/style.css`

## O Que Este Projeto E Hoje

Este repositorio parece ter nascido de um template do Google AI Studio/Vite, mas a aplicacao real e uma workstation sonora browser-only com visual cyberpunk retro.

O runtime atual nao usa React, Express, Gemini nem backend proprio. A experiencia inteira vive em tres arquivos:

- `index.html`: shell da interface, layout e IDs/classes consumidos pelo TypeScript.
- `src/main.ts`: estado global, sequenciador, presets, modos, Web Audio, visualizer, CLI e vocal matrix.
- `src/style.css`: tema visual, layout, animacoes e skins.

## Fonte Da Verdade

Nao assuma que `package.json` descreve a arquitetura real. Hoje existem dependencias e configuracoes de template que nao participam do fluxo principal.

Pontos importantes:

- `src/index.css` so importa Tailwind e nao dirige a UI atual.
- `vite.config.ts` expoe `GEMINI_API_KEY`, mas `src/main.ts` nao faz chamadas Gemini.
- Nao existe montagem React no DOM.
- O app depende de APIs nativas do navegador: `AudioContext`, `AnalyserNode` e `speechSynthesis`.

## Mapa Rapido Da Aplicacao

- Boot/UI: `initUI()`
- Parametros e controles: `params`, `controls`, `vals`, `updateParam()`, `updateUIFromParams()`
- Sequenciador: `sequences`, `toggleStep()`, `scheduleNote()`, `scheduler()`, `syncUI()`
- Memoria de loops: `memoryLayers`, `storeLoop()`, `clearLoops()`, `renderMemorySlots()`
- Presets e modos: `presets`, `loadPreset()`, `toggleMode()`
- Audio: `startAudio()`, `stopAudio()`, `playArp()`, `playDrone()`, `playImpact()`, `playPulse()`
- Visualizer: `drawVisualizer()`
- CLI/logs: `handleCommand()`, `logSystem()`, `printCLI()`
- Vocais/TTS: `initTTS()`, `renderVocalMatrix()`, `enqueueVocal()`, `processVocalQueue()`, `startVocalFX()`

## Como Trabalhar Aqui

- Preserve a arquitetura browser-only, a menos que a tarefa peca explicitamente uma migracao.
- Trate `src/main.ts` como arquivo sensivel: quase toda alteracao impacta estado global, DOM e audio ao mesmo tempo.
- Se adicionar ou renomear um controle visual, atualize tambem os seletores e bindings no TypeScript.
- Se alterar audio ou timing, mantenha o init tardio de `AudioContext` dentro de `startAudio()` para respeitar gesto do usuario.
- Se alterar tema/preset/modo, garanta ida e volta coerentes no DOM e no estado.

## Skills Locais

O repositorio inclui skills locais em `.codex/skills/` para acelerar manutencao:

- `neural-synth-engine`: audio, sequenciador, presets e modos
- `neural-synth-interface`: UI cyber, CSS, DOM wiring e vocal matrix

Consulte os `SKILL.md` correspondentes quando a tarefa cair nessas areas.
