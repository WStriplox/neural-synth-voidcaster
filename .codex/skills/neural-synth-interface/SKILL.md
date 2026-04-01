---
name: neural-synth-interface
description: Maintain and extend the cyber console interface, CSS themes, DOM wiring, CLI surface, and browser TTS controls in this repository. Use when editing `index.html`, `src/style.css`, DOM bindings in `src/main.ts`, panel layout, visual states, vocal matrix, themes, interface, UI, ou ajustes visuais deste projeto.
---

# Neural Synth Interface

## Start Here

Read these files before editing the interface layer:

- `AGENTS.md`
- `.codex/global-context.md`
- `.codex/rulebook.md`
- `index.html`
- `src/style.css`
- `src/main.ts`

Assume the UI is handcrafted and selector-driven. A renamed ID or class can silently break the app.

## Work In This Order

1. Identify the visual module or control you are touching in `index.html`.
2. Find the matching selector/event wiring in `src/main.ts`.
3. Update the visual language in `src/style.css`.
4. Re-check presets, modes, and dynamic classes that may reuse the same DOM surface.

High-risk areas:

- top-bar controls and status indicators
- sequencer step grid
- preset buttons and theme classes on `body`
- memory slots
- router/matrix fake telemetry panels
- CLI output/input shell
- vocal matrix inputs, selects, loop buttons, and FX state

## Follow These Interface Rules

- Preserve the retro OS / CRT / cyber-lab identity.
- Prefer CSS variables over scattering new hardcoded colors.
- Keep module/panel composition intact unless the task explicitly asks for a layout redesign.
- Keep `body` theme classes aligned with definitions in `src/style.css`.
- Keep every control ID/class consumed by `src/main.ts` valid.
- Keep the interface full-screen, immersive, and instrument-like instead of dashboard-like.

## When Editing The Vocal Matrix

Review these functions together:

- `initTTS()`
- `renderVocalMatrix()`
- `enqueueVocal()`
- `processVocalQueue()`
- `startVocalFX()`
- `stopVocalFX()`

Preserve queue-based playback and expect browser voice availability to vary.

## When Editing Themes Or Presets

Check the full chain:

- preset button markup
- `loadPreset()`
- `toggleMode()`
- `body` classes
- CSS theme sections

Do not introduce a new theme class in TypeScript without defining it in CSS.

## Done Criteria

Before closing the task, confirm:

- the layout still renders without broken panels
- buttons, sliders, selects, and CLI still respond
- theme changes actually appear in CSS
- vocal matrix controls still map to the right track state
- no selector rename left `document.getElementById` or `querySelectorAll` out of sync
