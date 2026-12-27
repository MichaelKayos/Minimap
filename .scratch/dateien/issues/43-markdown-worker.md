---
stage: verify
---

# 43: Renderaufträge begrenzen und wiederverwenden

**What to build:** Unveränderte Ergebnisse bleiben begrenzt im RAM und veraltete Aufträge werden verworfen.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q77, Q79, Q80, Q90](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Änderungen an Inhalt, Profil oder Sprache invalidieren passende Einträge. Schließen der Umgebung gibt den Cache frei.
- [x] Worker-Fehler, Zeitlimit und vertauschte Antwortreihenfolge testen. Aufwand vor und nach Wiederverwendung messen.

## Comments

- 232045f2 gebaut in Welle 1, Prüfung am Ende.
- 8 gezielte Tests bestanden. Wiederholung desselben Wechsels zwischen Quelle und Markdown brauchte im Fake keinen weiteren Auftrag nach den ersten beiden. Dies misst Aufträge, keine Laufzeit.
- In der gemeinsamen Schnellprüfung änderten sich die Quellen durch nachfolgende Merges. Lauf gestoppt. file-view.test.ts, TicketCopyPreview.test.ts und editing.test.ts bestanden mit den Tests für Blockzuordnung und Workerauftrag auf festem Stand (69/69). EnvironmentView.drawer.test.ts:276 meldete „expected null not to be null“ beim Workspace-Umschalter, auch im separaten Worktree mit unverändertem 1c8990e5.
- 13. Dezember 2026 · Cache, Fehler, Timeout und überholte Antworten in renderer.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
