# Contexto Global

## Visao Do Produto

Este projeto entrega uma interface de sintetizador/sequenciador em tela cheia com identidade de "sistema operacional musical". A proposta principal nao e CRUD nem app empresarial: e uma experiencia audiovisual no navegador com linguagem de laboratorio cyberpunk.

O usuario interage com:

- engine principal de audio
- sequenciador de 4 trilhas e 16 passos
- presets estilizados
- modos de intensidade (`prechorus`, `chorus`, `climax`)
- memoria de loops
- terminal/CLI cenografico
- vocal matrix com `speechSynthesis`
- visualizer em canvas dirigido por `AnalyserNode`

## Stack Real

Stack de execucao atual:

- Vite como dev/build tool
- TypeScript sem framework na camada de runtime
- HTML estatico em `index.html`
- CSS artesanal em `src/style.css`
- Web Audio API para sintese e FX
- Web Speech API para voces/TTS

Itens presentes no template, mas nao parte do comportamento atual:

- React
- Express
- Gemini / `@google/genai`
- Tailwind como linguagem dominante de UI

Esses itens nao devem ser tratados como dependencias ativas do produto sem uma decisao explicita de arquitetura.

## Mapa De Arquivos

- `index.html`
  - estrutura completa da pagina
  - modulos e paines
  - botoes e controles com IDs consumidos pelo TS

- `src/main.ts`
  - arquivo central da aplicacao
  - concentra estado global, DOM wiring, audio, TTS e visualizer

- `src/style.css`
  - identidade visual principal
  - layout em grade
  - temas e animacoes

- `src/index.css`
  - import simples de Tailwind
  - hoje nao representa a camada visual principal

- `vite.config.ts`
  - configuracao do bundler
  - resquicios do template do AI Studio

## Dominios Funcionais

### 1. Estado Musical

O estado central gira em torno de:

- `params`: timbre, envelope, filtro, delay, BPM e volume
- `sequences`: 4 trilhas booleanas (`arp`, `drone`, `impact`, `pulse`)
- `currentMode`: `normal`, `prechorus`, `chorus`, `climax`
- `memoryLayers`: camadas salvas que sobrepoem sequencias ativas

### 2. Agendamento E Playback

O sequenciador usa um loop classico de agendamento:

- `scheduler()` agenda eventos olhando alguns milissegundos a frente
- `nextNote()` move o ponteiro do passo
- `scheduleNote()` consolida sequencia viva + loops em memoria
- `syncUI()` usa `noteQueue` para refletir o passo em reproducao

Isso significa que alteracoes de timing, BPM, quantidade de passos ou tracks afetam audio e UI ao mesmo tempo.

### 3. Sintese

O app gera quatro comportamentos sonoros nativos:

- `playArp()`: voz tonal principal com ADSR, filtro e distorcao
- `playDrone()`: camada grave sustentada
- `playImpact()`: sub-hit com ruido/transiente
- `playPulse()`: click/pulso sintetico

O grafo compartilha `masterGain`, `analyser` e cadeia de delay. Alteracoes descuidadas aqui costumam gerar clipping, vazamento de nodes ou inconsistencias entre modo visual e modo sonoro.

### 4. Presets E Modos

Presets alteram `params` e, em alguns casos, tema visual e padroes de sequencia.

Os modos especiais funcionam como sobreposicoes temporarias:

- salvam estado anterior em `preModeState`
- aplicam um arranjo mais agressivo
- precisam restaurar corretamente ao voltar para `normal`

### 5. Visual Layer

O visualizer desenha uma paisagem em perspectiva no canvas a partir de `AnalyserNode`. O resto da interface segue um estilo CRT/OS:

- grades
- scanlines
- paineis modulares
- paleta neon baseada em CSS variables
- estados visuais acionados por classes no `body`

### 6. Vocal Matrix

A matriz vocal tem 4 tracks editaveis com:

- texto livre
- selecao de voz do navegador
- FX `none`, `robot`, `monster`
- opcao de loop

Existe uma fila serial para evitar sobreposicao descontrolada de utterances.

## Invariantes Importantes

- `AudioContext` deve iniciar apenas em resposta a interacao do usuario.
- IDs/classes definidos em `index.html` sao contrato com `src/main.ts`.
- Qualquer tema aplicado no `body` precisa existir em `src/style.css`.
- Qualquer novo parametro sonoro precisa refletir em estado, controles e sincronizacao visual.
- `memoryLayers` nao substitui a sequencia atual; ele a sobrepoe por passo.
- O projeto opera melhor como "instrumento interativo" do que como app orientado a dados.

## Debitos Tecnicos Reais

- `src/main.ts` esta muito concentrado e mistura muitas responsabilidades.
- O `package.json` ainda carrega sinais do template original.
- Nao ha suite de testes automatizados.
- A validacao principal e manual, no navegador.

## Direcao Recomendada

Ao evoluir o projeto:

- prefira extracoes por modulo somente quando a tarefa justificar
- mantenha a identidade audiovisual forte
- documente qualquer desvio da arquitetura browser-only
- trate performance, timing e coerencia de UI como requisitos de primeira ordem
