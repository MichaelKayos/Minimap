# 26: Bug: Ungespeicherte Eingaben an Releases gehen beim Schließen des Fensters ohne Frage verloren

**What to build:** Wer an einem Release etwas geändert und noch nicht gespeichert hat, wird gefragt, bevor das Fenster schließt oder Minimap endet.

**Type:** bug

**Status:** needs-triage

## Was passiert

Name, Zieldatum, Status, Freigabekriterien und die Züge der Planungsfläche liegen bis zum Speichern nur im Speicher (`src/renderer/src/stores/release-edits.ts`, `release-planning.ts`). Einen Wechsel der Ansicht überstehen sie. Für das Schließen des Fensters und das Beenden meldet sich keiner der beiden Stores an (`addLeaveCheck` in `stores/editing.ts`), also fragt niemand.

Gefunden am 25.12.2026 im Code von `main` (`2aa834abd`), beim Abgleich des App-Rahmens (oberflaechen-architektur/15). In der App ist es nicht nachgestellt. Beide Stores sagen in ihrem Kopf, dass die Eingaben auch den Wechsel der Umgebung nicht überstehen; ob dort gefragt werden soll, ist offen.

## Was passieren sollte

Minimap fragt wie bei anderer ungespeicherter Arbeit. Mit „Abbrechen“ bleibt das Fenster offen, und alle Eingaben sind noch da.

## Schritte zum Nachstellen

1. Feature Backlog, Ansicht „Releases“, ein Release öffnen und den Namen ändern, nicht speichern.
2. Das Fenster schließen: Es schließt ohne Frage.
3. Minimap neu öffnen: Der alte Name steht da.

Ebenso mit einer verschobenen Karte auf der Planungsfläche.

## Abnahmekriterien

- [ ] Mit ungespeicherten Eingaben an einem Release oder Zügen auf der Planungsfläche fragt Minimap vor dem Schließen des Fensters und vor dem Beenden; „Abbrechen“ lässt Fenster und Eingaben stehen.
  - Prüfung: critical · Unit-Test je Store, vor der Änderung rot, danach grün · test
- [ ] Ohne ungespeicherte Eingaben schließt das Fenster ohne Frage.
  - Prüfung: standard · Unit-Test · test

## Comments

- 2026-12-25, angelegt auf „ja“ des Nutzers. Zieht das Feature Backlog in seine Erweiterung um (oberflaechen-architektur/49), gehört die Frage in `leave` des Ansichts-Vertrags.
