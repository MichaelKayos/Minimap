---
description: "Kann eine laufende Claude-Code-Session aus einem anderen Terminal übernommen oder mitgeschrieben werden, und mit welchen Einschränkungen?"
---

# 02: Kann eine fremde, laufende Session übernommen oder mitgeschrieben werden?

**Früher:** `session-app/02`

Map: [Session-App](../specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Kann eine App eine Claude-Code-Session, die gerade in einem anderen Terminal läuft, live mitlesen, übernehmen oder mitschreiben? Zu prüfen sind:

- `claude --resume` / `--continue`, auch auf eine laufende Session
- Remote Control
- Claude Agent SDK (Sessions fortsetzen, Streaming)
- Hooks
- tmux oder Terminal-Multiplexer als Zwischenschicht

Ergebnis: Welche Stufe ist erreichbar (nur lesen, fortsetzen nach Ende, live mitschreiben)? Mit welchen Einschränkungen, und funktioniert es unter macOS und Windows?

## Answer

- **Live übernehmen geht offiziell, aber mit einem Schritt im fremden Terminal:** Dort `/bg` (oder `←`) drücken. Danach öffnet die App dieselbe laufende Session mit `claude attach <id>` (macOS und Windows).
- **Gleichzeitig mitschreiben** geht dokumentiert nur mit Remote Control, und zwar über claude.ai/code bzw. die Claude-App, nicht über eine eigene App. Bei tmux geht es nur, wenn die Session schon in tmux gestartet wurde (Windows nur über WSL).
- **Nur lesen** geht immer: `claude agents --json` (Live-Status), Hooks, SDK `getSessionMessages()`.
- **Fortsetzen nach Ende** geht mit `--resume` / `--continue` (`--fork-session` für eine Kopie). Kein `--resume` auf eine noch laufende interaktive Session, sonst schreiben zwei Prozesse in ein Transcript.

[Rechercheergebnis](../research/session-app/02-laufende-session-uebernehmen.md)
