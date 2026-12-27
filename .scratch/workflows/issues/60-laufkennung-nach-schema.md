---
stage: verify
---

# 60: Laufkennungen nach Ereignistyp auswerten

**What to build:** Das Feld run einer eigenen Nutzlast wird pauschal als Workflow-Laufkennung interpretiert.

**Type:** bug

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · A5](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 59

**Status:** ready-for-agent

## Was passiert

Das Feld run einer eigenen Nutzlast wird pauschal als Workflow-Laufkennung interpretiert.

## Erwartet

Ein erlaubtes eigenes Ereignis mit run gleich finished ist für die passende eigene Umgebung weiterhin gültig.

## Umfang

PR #288, zuletzt 11c648cd7. In src/main/workflows/triggers/events.ts die Zuordnung für eventLineage und ownRun an die tatsächlichen Katalogtypen mit Laufbezug binden. Die Projektprüfung aus workflows/59 und die Zyklusprüfung bleiben erhalten.

## Abnahmekriterien

- [x] Ein erlaubtes eigenes Ereignis mit run gleich finished ist für die passende eigene Umgebung weiterhin gültig.
  - Prüfung: review · Der Startkandidat und die Warteprüfung verwerfen den Textwert nicht als fremden Lauf. · manual
  - Beleg: test · event-triggers.test.ts und A5 lassen ein eigenes Nutzlastfeld run im gebundenen Projekt zu. · be7dac10f
- [x] Ein echtes Workflow-Ereignis mit fremder oder unbekannter Laufkennung löst keine Wirkung aus.
  - Prüfung: review · Kontrollfälle für lokalen Lauf, fremden Lauf und eine Workflow-Meldung ohne Laufbezug unterscheiden die drei Fälle. · manual
  - Beleg: test · Die Gegenproben und die Tests der Workflow-Auslöser lehnen fremde Laufkennungen und die gleiche Kennung aus einer anderen Umgebung ab. · be7dac10f
- [x] Die einzige Zuordnungsregel wird von Start und Warten gemeinsam verwendet.
  - Prüfung: review · Ein tabellengetriebener Test vergleicht beide Wege einschließlich Git-Herkunft und Selbstbezug. · manual
  - Beleg: test · Die gemeinsame Auswahl wird von Auslöser und Wartepunkt verwendet. event-triggers.test.ts prüft die Regeln zum eigenen Git-Commit. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 31e6763c9 · Ein beliebiges Feld run einer Erweiterung ist keine Laufkennung. Nur die im Katalog festgelegten Laufereignisse werden zugeordnet. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
