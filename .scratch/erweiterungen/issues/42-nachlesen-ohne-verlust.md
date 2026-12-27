---
stage: verify
---

# 42: Live-Ereignisse beim Nachlesen einmal zustellen

**What to build:** Ein während des Nachlesens eingehendes Ereignis kann in src/extension-host/events.ts als schon verarbeitet entfallen.

**Type:** bug

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · A1](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** prozesse-und-zusammenbau/13

**Status:** ready-for-agent

## Was passiert

Ein während des Nachlesens eingehendes Ereignis kann in src/extension-host/events.ts als schon verarbeitet entfallen.

## Erwartet

Eine leere Journalantwort mit einem parallel empfangenen Ereignis liefert es genau einmal aus.

## Umfang

PR #288, zuletzt 11c648cd7. Im Host den Eingangspuffer von der Duplikaterkennung trennen. Die zuletzt empfangene ID ist kein Beleg für eine Auslieferung. Den bestehenden Cursor und die Filter aus #288 weiterverwenden. Testort tests/unit/extension-host/events.test.ts.

## Abnahmekriterien

- [x] Eine leere Journalantwort mit einem parallel empfangenen Ereignis liefert es genau einmal aus.
  - Prüfung: review · Zwischen Abruf ab start:1 und Auflösung einmal start:2 zustellen. Die beobachtete Folge ist ausschließlich start:2. · manual
  - Beleg: test · events.test.ts im Erweiterungs-Host und Gegenprobe A1 liefern start:2 beim leeren Journal genau einmal. · be7dac10f
- [x] Ein Journalereignis und mehrere passende Filter erzeugen je aktiver Anmeldung genau eine Zustellung derselben ID.
  - Prüfung: review · Zwei angemeldete Empfänger erhalten jeweils genau einen Treffer. Weitere IDs folgen in Eingangsreihenfolge. · manual
  - Beleg: test · events.test.ts prüft überlappende Filter, Reihenfolge und getrennte Empfänger. · be7dac10f
- [x] Nach abgelaufenem Cursor bleibt der vorgesehene Abgleich sichtbar. Der nächste Abruf erbt keinen alten Eingangspuffer.
  - Prüfung: review · Zwei Nachlesezyklen einschließlich expired hinterlassen keine liegengebliebenen Ereignisse. · manual
  - Beleg: test · events.test.ts prüft den abgelaufenen Cursor und den leeren Puffer im Folgelauf. run.test.ts prüft das Zeitfenster vor der Cursorentscheidung. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · cab670ae0 · Meldungen während des Nachlesens bleiben erhalten. Die Gegenprobe liefert start:2 einmal. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
