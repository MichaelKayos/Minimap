---
name: "projekt-aufsetzen"
description: 'Richtet ein frisch geklontes Projekt ein: Abhängigkeiten, Umgebung, erster Build und Test, Konventionen, offene Fragen. Use when the user wants to start the workflow "Projekt aufsetzen".'
metadata:
  minimap-workflow: "wf-projekt-aufsetzen"
  minimap-version: "3"
  minimap-fingerprint: "56dfa23411ada79e"
---

# Projekt aufsetzen

This skill describes the workflow "Projekt aufsetzen" in its published version `3`. Follow `AGENTS.md`.

> Richtet ein frisch geklontes Projekt ein: Abhängigkeiten, Umgebung, erster Build und Test, Konventionen, offene Fragen.

## Steps

Work through the steps in order. Each step says how to go on.

### 1. Abhängigkeiten installieren

Run this command:

> ```
> <Installationsbefehl>
> ```

Replace placeholders in angle brackets with the matching command of this project. If you cannot find it, ask the user.

Go on with step 2.

### 2. Umgebung prüfen

Run this command:

> ```
> <Prüfbefehl>
> ```

Replace placeholders in angle brackets with the matching command of this project. If you cannot find it, ask the user.

Go on with step 3.

### 3. Erster Build

Run this command:

> ```
> <Build-Befehl>
> ```

Replace placeholders in angle brackets with the matching command of this project. If you cannot find it, ask the user.

Go on with step 4.

### 4. Erster Test

Run this command:

> ```
> <Testbefehl>
> ```

Replace placeholders in angle brackets with the matching command of this project. If you cannot find it, ask the user.

Go on with step 5.

### 5. Ticket-Konventionen lesen

Instruction:

> Lies AGENTS.md und die Dateien unter docs/agents/. Fasse zusammen, wo Tickets liegen, welche Status es gibt und wie eine Abnahme abläuft.

Go on with step 6.

### 6. Offene Fragen klären

Stop and ask the user.

Ask for these values:

- `task-5.answers` (text, required)

Possible answers:

- accept: The step is done.
- reject: Cancel the process.
- revise: Go back to the step the user names (step 1, 2, 3, 4 or 5).

After this, the process is done.

## Done when

- [ ] Step 1: the command has finished without error (exit code 0)
- [ ] Step 2: the command has finished without error (exit code 0)
- [ ] Step 3: the command has finished without error (exit code 0)
- [ ] Step 4: the command has finished without error (exit code 0)
- [ ] Step 5: the user has confirmed the result
- [ ] Step 6: the user has confirmed the result

## If it fails

- If a step without its own rule fails, stop and ask the user instead of going on.
