---
stage: verify
---

# 44: Pflichtprüfungen beim Hostwechsel erhalten

**What to build:** Während eines Host-Neustarts erscheint eine angemeldete Pflichtprüfung vorübergehend als nicht vorhanden.

**Type:** bug

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · A3](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** prozesse-und-zusammenbau/13

**Status:** ready-for-agent

## Was passiert

Während eines Host-Neustarts erscheint eine angemeldete Pflichtprüfung vorübergehend als nicht vorhanden.

## Erwartet

Der Test hält refresh nach dem Ausstieg an. Neue Läufe und Aufgaben warten, bis ihre verpflichtende Prüfung eine gültige Entscheidung liefert.

## Umfang

PR #288, zuletzt 11c648cd7. In src/main/ipc/plugins/extension-host.ts und src/main/workflows/intercept/registry.ts die benötigten Prüfungen von der aktuellen Verbindung trennen. Vor Lauf und Aufgabe dieselbe Ausfallregel in src/main/workflows/intercept/gate.ts anwenden. Keine Änderung der Rechteentscheidung aus ADR 0033 in diesem Ticket.

## Abnahmekriterien

- [x] Der Test hält refresh nach dem Ausstieg an. Neue Läufe und Aufgaben warten, bis ihre verpflichtende Prüfung eine gültige Entscheidung liefert.
  - Prüfung: critical · Bei Ausfall steht der Lauf mit Grund interceptor. Vor der Entscheidung erreicht kein Auftrag den Ausführungsadapter. · manual
  - Beleg: test · extension-host-intercept.test.ts und A3 halten die Pflichtprüfung während des Neustarts für Lauf und Aufgabe aufrecht. · be7dac10f
- [x] Ein überholter Host kann keine neue Prüfung abschließen. Wiederholen und bewusstes Überspringen sind im Journal je Schritt unterscheidbar.
  - Prüfung: critical · Mit zwei Host-Generationen und verspäteter Antwort wird genau die richtige Anfrage erledigt. · manual
  - Beleg: test · Der Test mit zwei Verbindungen verwirft die verspätete Antwort des alten Hosts. Nur die Antwort der neuen Verbindung erreicht die wartende Prüfung. · be7dac10f
- [x] Bewusstes Abschalten, fehlende Deklaration, isolierter Testlauf und Startfehler sind getrennte Fälle.
  - Prüfung: critical · Ohne angemeldete Pflichtprüfung gibt es keinen künstlichen Wartezustand. Der Prozessausfall einer erforderlichen Prüfung erzeugt ihn dagegen zuverlässig. · manual
  - Beleg: test · extension-host-intercept.test.ts prüft Ladefehler, bewusstes Abschalten und eine Erweiterung ohne Pflichtdeklaration. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 8f40e2a11 · Die Pflichtprüfung bleibt beim Neustart im Sollbestand. Der Lauf wartet, bis der berechtigte Host wieder antworten kann. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
