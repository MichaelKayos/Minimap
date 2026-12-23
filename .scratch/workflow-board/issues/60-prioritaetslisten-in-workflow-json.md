---
stage: verify
---

# 60: Prioritätslisten in `workflow.json`

**What to build:** Die Reihenfolge der Features steht in der Workflow-Konfiguration: `features` je Eintrag in `epics` und `looseFeatures` für Features ohne Epic; Feature Backlog, Seitenleiste und Autopilot lesen sie.

**Type:** task

**Status:** claimed

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q87, Q93; ändert 48 Entscheidung 6.

## Abnahmekriterien

- [x] Schema (Valibot) für `epics[].features` und `looseFeatures`; ungültige Einträge fallen weg, unbekannte Schlüssel bleiben (48 Entscheidung 4); Schreiben in Repo-Datei oder lokal nach den Regeln von `epics`.
  - Prüfung: standard · Unit-Tests für Lesen, Schreiben, Erhalt fremder Schlüssel · manual
- [x] Eine reine Funktion ordnet Epics und Features nach den Listen; nicht gelistete am Ende alphabetisch; Features, die ihr Epic wechseln, wandern in dessen Liste ans Ende.
  - Prüfung: standard · Unit-Tests · manual
- [x] Feature Backlog (Epic-Karten, geöffnetes Epic, „Weitere Features“) und Seitenleiste nutzen diese Reihenfolge statt Dringlichkeit; die Zeile „brauchen dich“ bleibt.
  - Prüfung: standard · Komponententests · studio
- [x] `docs/agents/issue-tracker.md` beschreibt die Listen (bisher „workflow.json holds no list of features per epic“); Spec 48 als geändert vermerkt.
  - Prüfung: standard · Doku nennt beide Listen · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.

2026-12-19: Gebaut in Welle 1 (57aeec30d, abbfebda0, acb9cf9bc), zusammengeführt in feature/workflow-board; Prüfung am Ende.

2026-12-19: Fertig gebaut mit implement-feature, Zweig feature/workflow-board, Entwurf #262 in den Zweig von #125. CI grün auf 144676865 (Lauf 50510618197; E2E-Fall „Die Leiste anpassen“ beim ersten Lauf gescheitert, im Wiederholungslauf bestanden: Flake, nicht in diesem Bereich). quality:change gegen den Zweigstart ohne neuen Befund (eine Stil-Warnung danach behoben). Drei Durchsichten (Kriterien, Zusammenspiel, Konventionen), P1 und P2 behoben. Offen: Das Abholen des Autopiloten folgt der Priorität erst mit always-on-agents/21.
