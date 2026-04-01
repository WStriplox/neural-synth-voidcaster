---
name: neural-synth-engine
description: Maintain and extend the Web Audio sequencer, presets, memory layers, playback modes, analyser-driven visuals, and timing-sensitive engine logic in this repository. Use when editing `src/main.ts` behavior tied to `AudioContext`, note scheduling, synth voices, step logic, presets, loops, modos, sequenciador, or audio engine changes.
---

# Neural Synth Engine

## Start Here

Read these files before editing engine behavior:

- `AGENTS.md`
- `.codex/global-context.md`
- `.codex/rulebook.md`
- `src/main.ts`

Treat `src/main.ts` as the engine source of truth. Do not infer runtime behavior from template dependencies alone.

## Use This Skill To Work In The Right Order

1. Map the affected cluster before editing.
2. Change state contracts first, then UI sync, then audio node behavior.
3. Verify that presets, modes, and memory overlays still make sense after the change.
4. Keep user-facing CLI/log feedback aligned with the new behavior.

Relevant clusters in `src/main.ts`:

- `params`, `controls`, `vals`, `updateParam()`, `updateUIFromParams()`
- `sequences`, `toggleStep()`, `nextNote()`, `scheduleNote()`, `scheduler()`, `syncUI()`
- `memoryLayers`, `storeLoop()`, `clearLoops()`, `renderMemorySlots()`
- `presets`, `loadPreset()`, `toggleMode()`
- `startAudio()`, `stopAudio()`, `updateDelayTime()`
- `playArp()`, `playDrone()`, `playImpact()`, `playPulse()`
- `drawVisualizer()`

## Follow These Engine Rules

- Keep `AudioContext` creation inside `startAudio()`.
- Keep `startAudio()` idempotent; do not create duplicate master/analyser/delay chains.
- Keep `noteQueue` as the bridge between scheduled playback and visual step highlighting.
- Keep `memoryLayers` as an additive overlay on top of the live sequence.
- Keep mode transitions reversible through `preModeState`.
- Keep oscillator/filter/gain nodes explicitly stopped or disconnected by time.

## When Adding Or Changing Parameters

Update the full chain together:

- `SynthParams`
- default `params`
- DOM control lookup in `controls`
- numeric label lookup in `vals`
- `updateParam()`
- `updateUIFromParams()`
- any preset or mode that should know about the new parameter
- any live node sync that depends on it

## When Changing Timing Or Step Logic

Review all of these together:

- `NUM_STEPS`
- sequence defaults
- generated step buttons in `initUI()`
- `nextNote()`
- `scheduleNote()`
- `syncUI()`
- memory layer storage/rendering

Avoid changing the 16-step assumption unless the task explicitly asks for it.

## Done Criteria

Before closing the task, confirm:

- audio still starts only after user interaction
- playback stops cleanly
- presets still load coherent state
- `prechorus`, `chorus`, and `climax` can return to `normal`
- step highlighting still matches scheduled playback
- loop memory still stores and overlays correctly
