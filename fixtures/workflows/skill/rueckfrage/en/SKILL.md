---
name: "entwurf-abstimmen"
description: 'Runs the workflow "Entwurf abstimmen". Use when the user wants to start the workflow "Entwurf abstimmen".'
metadata:
  minimap-workflow: "wf-rueckfrage"
  minimap-version: "3"
  minimap-fingerprint: "08ad2acd5f4897ff"
---

# Entwurf abstimmen

This skill describes the workflow "Entwurf abstimmen" in its published version `3`. Follow `AGENTS.md`.

## Steps

Work through the steps in order. Each step says how to go on.

### 1. Entwurf schreiben

Instruction:

> Schreib einen Entwurf.

Go on with step 2.

### 2. Entwurf freigeben

Stop and ask the user.

Ask for these values:

- `ask.hinweis` (text)
- `ask.ok` (yes or no, required)

Possible answers:

- accept: The step is done.
- reject: Cancel the process.
- revise: Go back to the step the user names (step 1).

The answer decides in step 3 how to go on.

Go on with step 3.

### 3. Freigegeben?

Decide:

- If `ask.ok` is `true`: Go on with step 4.
- Otherwise: Go back to step 1. Set a limit: decide beforehand how often you go back. Once the limit is reached, stop and ask the user.

### 4. Veröffentlichen

Instruction:

> Veröffentliche den Entwurf.

After this, the process is done.

## Done when

- [ ] Step 1: the user has confirmed the result
- [ ] Step 2: the result is available
- [ ] Step 4: the user has confirmed the result

## If it fails

- If a step without its own rule fails, stop and ask the user instead of going on.
