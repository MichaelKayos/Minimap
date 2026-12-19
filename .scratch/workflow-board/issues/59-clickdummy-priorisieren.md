# 59: Clickdummy: Priorisieren im Feature Backlog

**What to build:** Der Clickdummy `workflow-board/priorisieren` (Skill `ui-clickdummy`) zeigt das Ordnen von Epics und Features per Ziehen und Tastatur und das Wort „Autopilot“ an Feature-Karten.

**Type:** prototype

**Status:** resolved

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q87, Q93, Q104, Q105, Q111.

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/workflow-board/prototype/priorisieren/` aus den echten Komponenten des Feature Backlogs.
  - Prüfung: standard · Zustände per Panel „Prototyp“ erreichbar · studio
- [x] Ziehen von Epic-Karten, von Features im geöffneten Epic und unter „Weitere Features“; Seitenleiste folgt; bei Suche kein Ziehen.
  - Prüfung: standard · Ablegeposition eindeutig sichtbar · studio
- [x] „Nach oben“/„Nach unten“ im Kontextmenü und Alt+↑/↓ an der fokussierten Karte.
  - Prüfung: standard · Fokus bleibt auf der bewegten Karte · studio
- [x] Autopilot: Schalter an Feature- und Epic-Karten (Q116, statt Wort und Menüeintrag), Wort im Board-Kopf, Schalter in „Feature bearbeiten“; „lokal gespeichert“ ohne `.minimap/workflow.json`.
  - Prüfung: standard · leise, Zustand als Wort · studio
- [x] Keine erklärenden Hinweissätze oder Tooltips.
  - Prüfung: review · keine Erklärtexte · studio

## Comments

2026-12-19: Bei der Person: Clickdummy-Runden mit dem Nutzer.

**2026-12-19, Runde 1:** [Clickdummy](../prototype/priorisieren/README.md) auf der Werkbank (`npm run clickdummy -- workflow-board/priorisieren`), ganzes Fenster, Daten dieses Repos. Entschieden mit dem Nutzer: Karten machen beim Ziehen Platz (keine Einfügelinie). Durchgeklickt in Chromium (Playwright): Epic ziehen, Alt+↑ an einer Epic-Karte (Fokus bleibt), Feature unter „Weitere Features“ ziehen; Protokoll zeigt `workflow.save-config` je Liste. Bilder bei 1280, 1030 und 700 px. Noch nicht gezeigt: Wort im Kopf des Boards und Schalter in „Feature bearbeiten“.

**2026-12-19, Runde 2:** Ziehen vom Nutzer bestätigt. Dazu: Wort „Autopilot“ im Kopf des Boards hinter den Zählern (am Namen hätte es den Titel bei 1030 px auf drei Zeilen gebrochen), Schalter „Autopilot“ in „Feature bearbeiten“ vor „Ordner“, gilt mit „Speichern“, auch als einzige Änderung. Durchgeklickt (Playwright): Schalter aus, Speichern, Dialog zu, Wort weg, `workflow.write-spec` im Protokoll. Zustände `#board`, `#bearbeiten`.

**2026-12-19, Runde 3:** Auf Wunsch des Nutzers Schalter „Autopilot“ an jeder Feature- und Epic-Karte (Q116) statt Wort und Menüeintrag. Durchgeklickt (Playwright): Klick und Leertaste am Epic schalten alle Features, Klick an einer Feature-Zeile schaltet sie, die Seite bleibt. Bilder bei 1280, 1030 und 700 px.

2026-12-19: Vom Nutzer abgenommen. Ticket geschlossen; 61 und 62 sind frei für den Autopilot.
