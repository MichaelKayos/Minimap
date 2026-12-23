# 28: Dialog „Autopilot“ über Rechner hinweg

**What to build:** Der Dialog „Autopilot“ und sein Knopf zeigen Holen, Prüfbremse, „Auf anderem Rechner“, *Frage offen*, die Markierung im Repo und den Umzug wie im Clickdummy aus Ticket 18.

**Type:** task

**Blocked by:** 18, 20, 22, 23, 24, 25, 26, 27

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q89, Q96, Q98, Q105, Q107, Q109.

## Abnahmekriterien

- [ ] Einstellungen: Holintervall, Prüfbremse, „Gemergte Worktrees entfernen“; Features als Markierung mit „im Repo gespeichert“, schreibt `spec.md`.
  - Prüfung: standard · Komponententests · studio
- [ ] Knopf und Untertitel: *offline*, „wartet auf Prüfung (n)“, Grund eines angehaltenen Vorspulens.
  - Prüfung: standard · Komponententests · studio
- [ ] Abschnitt „Auf anderem Rechner“; Läufe mit *Frage offen*; Angebot „Auswahl ins Repo übernehmen“ und „Keine Features für den Autopilot“.
  - Prüfung: standard · E2E-Journey nach `docs/e2e-teststrategie.md` · studio
- [ ] Live geprüft (`npm run live`) in schmaler und breiter Ansicht.
  - Prüfung: review · Bildschirmfotos · studio

## Comments

2026-12-19: Übergabe an den Autopilot.
