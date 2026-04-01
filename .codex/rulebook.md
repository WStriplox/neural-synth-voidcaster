# Livro De Regras

## Regra 1: Respeite A Arquitetura Atual

Nao introduza React, backend, Gemini, Express ou uma reescrita estrutural como efeito colateral de uma tarefa pequena. O produto real hoje e uma SPA browser-only baseada em HTML + TypeScript + CSS.

## Regra 2: Trate O Trio Principal Como Contrato

Sempre considere estes arquivos em conjunto:

- `index.html`
- `src/main.ts`
- `src/style.css`

Se um seletor, ID, classe, tema, botao ou painel mudar em um, confira o impacto nos outros dois.

## Regra 3: Nao Confie No Template Mais Do Que No Codigo

`package.json`, `vite.config.ts` e `.env.example` mostram capacidades herdadas do template. Antes de documentar ou implementar algo, confirme se o fluxo existe mesmo em `src/main.ts` e no DOM.

## Regra 4: Preserve O Gesto De Inicio Do Audio

Nao antecipe a criacao do `AudioContext` para o carregamento da pagina. O init tardio em `startAudio()` e parte do contrato com o navegador e evita bloqueio de autoplay.

## Regra 5: Ao Criar Ou Alterar Parametros, Atualize O Ciclo Completo

Qualquer novo parametro ou ajuste de parametro deve ser refletido em:

- `SynthParams`
- `params`
- `controls`
- `vals`
- `updateParam()`
- `updateUIFromParams()`
- presets afetados
- sincronizacao com nodes de audio, se houver

## Regra 6: Sequenciador E Memoria Devem Permanecer Coerentes

Mudancas em steps, tracks, velocidade, BPM ou logica de disparo exigem revisao conjunta de:

- `sequences`
- `NUM_STEPS`
- geracao da UI em `initUI()`
- `scheduleNote()`
- `nextNote()`
- `syncUI()`
- `memoryLayers`

Nao mude a grade de 16 passos sem atualizar todos esses pontos.

## Regra 7: Modos Precisam Ser Reversiveis

`prechorus`, `chorus` e `climax` sao overlays temporarios. Qualquer alteracao nesses modos deve manter:

- snapshot correto em `preModeState`
- restauracao ao voltar para `normal`
- classes do `body` sincronizadas
- botoes ativos/inativos consistentes

## Regra 8: Preserve Observabilidade Cenografica

Se o comportamento do usuario muda, atualize tambem:

- `logSystem()`
- `printCLI()`

Esses feedbacks fazem parte da experiencia, nao sao apenas debug.

## Regra 9: Mantenha A Identidade Visual

Ao editar UI/CSS:

- use CSS variables antes de criar cores hardcoded novas
- preserve a linguagem CRT/cyber/OS
- mantenha a hierarquia modular de paineis
- confirme que classes de tema usadas no TS existem no CSS

Evite diluir o visual em componentes genericos ou look de dashboard SaaS.

## Regra 10: Vocal Matrix E Uma Fila, Nao Um Mixer Livre

Ao mexer em TTS:

- preserve a fila `vocalQueue`
- evite empilhar utterances sem controle
- limpe FX com `stopVocalFX()`
- nao assuma disponibilidade identica de vozes entre navegadores

## Regra 11: Evite Estado Global Solto Sem Necessidade

Como `src/main.ts` ja e monolitico, novo estado global deve entrar apenas quando realmente fizer parte do fluxo principal. Sempre prefira encaixar a mudanca em estruturas existentes antes de criar novos "switches" paralelos.

## Regra 12: Valide No Nivel Certo

Como nao ha testes automatizados hoje, use ao menos este checklist manual quando alterar comportamento:

- a pagina abre sem quebrar layout
- `ENGAGE_SYSTEM` inicia audio sem erro
- `EMERGENCY_HALT` interrompe playback e reseta UI
- presets continuam carregando
- modos entram e saem corretamente
- steps refletem estado visual e sonoro
- slots de memoria armazenam e sobrepoem loops
- vocal matrix continua tocando e respeitando fila

## Regra 13: Documente Divergencias Importantes

Se uma tarefa exigir quebrar alguma regra acima, deixe isso explicito no contexto global ou no proprio `AGENTS.md` para que o proximo agente nao trabalhe com premissas antigas.
