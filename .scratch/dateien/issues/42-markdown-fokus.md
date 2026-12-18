---
stage: verify
---

# 42: Fokusmodus mit sicherer Rückkehr

**What to build:** Eine Taste oder die Leiste blendet andere Felder vorübergehend aus.

**Type:** task

**Blocked by:** 38

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q11, Q63, Q70, Q75](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Esc schließt zuerst das oberste Overlay, dann den Fokusmodus. Anordnung und Tastaturfokus kehren zurück.
- [x] Mit laufender Session und ungespeichertem Entwurf prüfen, dass kein Prozess neu startet und kein Text verloren geht.

## Comments

- 7a37633a1 gebaut in Welle 5, Prüfung am Ende.
- 7a37633a1. EnvironmentView.drawer.test.ts prüft drei neue Fokusfälle. Der bestehende Umschalter-Test wartet auf dynamische Importe. Der Nachtest mit --testTimeout=30000 bestand 16/16, die normale Frist bleibt zu prüfen.
- 13. Dezember 2026 · Anordnung, Entwurf und Terminalidentität in EnvironmentView.drawer.test.ts mit simulierter Session geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
