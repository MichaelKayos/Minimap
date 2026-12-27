---
stage: verify
---
# 15: Codex-Terminal auf allen Systemen

**What to build:** Codex startet als Terminal-Session unter Windows x64, macOS und Linux, wählbar im Startdialog ohne Experiment-Schalter.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D15, D16 · [Agent Providers](../../agent-providers/spec.md)

## Abnahmekriterien

- [x] Mit installierter Codex-CLI bietet der Startdialog für Codex „Terminal“ unter Windows x64, macOS und Linux an, ohne Schalter in den Einstellungen. Wer Codex-Terminals heute eingeschaltet hat, behält sein Verhalten.
  - Prüfung: review · Test je Plattform mit Fake-Plattform · manual
- [x] Start, Wiederanbindung nach dem Neuladen und Schließen wirken auf allen drei Systemen wie unter Windows x64.
  - Prüfung: review · Unit-Tests je Plattform, E2E mit Ersatzprogramm unter Linux · manual
- [x] Fehlt die CLI oder ist sie abgemeldet, nennt der Startdialog den Grund und den nächsten Schritt.
  - Prüfung: standard · Komponententest beide Fälle · studio
- [x] Ein echter Start ist je System geprüft oder als offen vermerkt.
  - Prüfung: critical · Abnahme in 13 · manual

## Comments

2026-12-23: Neu aus dem Anwendungsfall des Nutzers (D15, D16).

2026-12-24: Gebaut in Welle 6, Prüfung am Ende. Commit `3609a4d1e`. Ein gespeichertes „aus“ des alten Schalters gilt nicht mehr; ausblenden lässt sich das Codex-Terminal nur mit Codex als Ganzem. Offen für 13, je System (Windows x64, macOS, Linux): Start mit einem Prompt mit Anführungszeichen, `&` und `$HOME`; Start aus dem Programmmenü mit Codex aus npm oder nvm; Neuladen des Fensters; Schließen während eines Befehls, danach kein übriger Prozess; Hinweis nach `codex logout`; Grund ohne installierte CLI; altes Profil mit Schalter an und aus.

2026-12-24: Prüfung: Kriterien 1 bis 3 gegen nachgebaute Programme erfüllt (`codex-terminal-systems.test.ts`, `NewSessionDialog.codex.test.ts`). Kriterium 4: Echte Starts sind auf keinem System geprüft und als offen für 13 vermerkt. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
