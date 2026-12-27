# 18: Clickdummy: Autopilot über Rechner hinweg

**What to build:** Der Clickdummy `always-on-agents/rechneruebergreifend` (Skill `ui-clickdummy`) zeigt den Dialog „Autopilot“ mit Holen, Prüfbremse, „Auf anderem Rechner“, *Frage offen* und dem Umzug der lokalen Auswahl.

**Type:** prototype

**Status:** ready-for-human

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q89, Q94, Q96, Q98, Q99, Q105, Q107, Q109, Q111.

## Abnahmekriterien

- [ ] Clickdummy unter `.scratch/always-on-agents/prototype/rechneruebergreifend/`, aufbauend auf `prototype/autopilot/`.
  - Prüfung: standard · Zustände per Panel „Prototyp“ erreichbar · studio
- [ ] Einstellungen: Holintervall (aus, Minuten), Prüfbremse (0 = ohne Grenze, ab Werk 5), „Gemergte Worktrees entfernen“; Features als Markierung mit „im Repo gespeichert“.
  - Prüfung: standard · Felder gelten erst mit „Übernehmen“ (Q31) · studio
- [ ] Knopf und Untertitel in den Zuständen „Autopilot · offline“, „Autopilot · wartet auf Prüfung (5)“ und Vorspulen angehalten (*auseinandergelaufen*, *ungespeicherte Änderungen*).
  - Prüfung: standard · Zustand als Wort, Farbe nur als Status · studio
- [ ] Abschnitt „Auf anderem Rechner“ mit Branch und PR-Link, ohne „Erneut starten“; Lauf mit Ergebnis *Frage offen*.
  - Prüfung: standard · nur lesend · studio
- [ ] Angebot „Auswahl ins Repo übernehmen“ und leerer Zustand „Keine Features für den Autopilot“.
  - Prüfung: standard · Angebot verschwindet nach Übernahme · studio
- [ ] Keine erklärenden Hinweissätze oder Tooltips.
  - Prüfung: review · keine Erklärtexte · studio

## Comments

2026-12-19: Bei der Person: Clickdummy-Runden mit dem Nutzer.
