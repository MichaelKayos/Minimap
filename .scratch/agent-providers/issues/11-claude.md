---
stage: verify
---

# 11: Claude-Hintergrundweg kapseln

**What to build:** Bestehende Sessions, Daten, Prüfungen und Inbox-Turns über die registrierte Claude-Instanz erreichbar machen.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

[Grundlage](../specs/architektur.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Start, Attach, Übernahme, Umbenennen, Stoppen, /clear, /bg, Verlauf und Inbox bestehen die Regressionstests.
- [x] Ohne Codex bleiben Altprofile und Berechtigungen unverändert. Ohne Claude funktionieren unabhängige Angebote.

## Comments

12. Dezember 2026 · Welle 5, e2580795f. 100 gezielte Tests grün. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 5 mit e2580795f, 6c1f9ffcc. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Claude im Hauptordner und im Worktree anhängen, danach die Freigabe des Worktrees prüfen.
