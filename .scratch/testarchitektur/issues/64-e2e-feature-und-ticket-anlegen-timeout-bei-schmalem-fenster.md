# 64: E2E „legt Feature und Ticket an …“ läuft bei schmalem Fenster in den Timeout

**Früher:** `workflow-board/45`

**What to build:** Der E2E-Fall „legt Feature und Ticket an, startet daraus eine Session und springt zwischen beiden“ im Block `Workflow-Board (workflow-board/09)` überschreitet bei einem Fenster von 1008 × 700 das Zeitlimit von 45 s. Ursache klären und den Fall auch bei schmalem Fenster stabil machen.

**Type:** bug

**Status:** needs-triage

## Was passiert

Mit einem Inhaltsbereich von 1008 × 700 (so klein wie die Bildschirme der CI-Runner) bricht der Fall nach 45 s ab: „Timeout of 45000ms exceeded“. Die übrigen acht Fälle des Blocks laufen bei derselben Größe durch. In CI (Commit `7f30b22`) lief der Fall durch; ob die Fenstergröße dort genauso klein war, ist nicht geprüft.

## Was passieren sollte

Der Fall läuft auch bei schmalem Fenster durch, in dem die offenen Ticket-Details über dem Board liegen. Klickt der Test dabei Karten oder Knöpfe im Board an, schließt er vorher die Details oder wechselt per Tastatur (siehe `openCard` und `closeDetails` in `tests/e2e/minimap.e2e.mjs`).

## Schritte zum Nachstellen

1. In `tests/e2e/minimap.e2e.mjs` direkt unter `describe('Workflow-Board (workflow-board/09)', …)` vorübergehend einfügen:
   `beforeEach(() => browser.electron.execute((electron) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht'))?.setContentSize(1008, 700)))`
2. `MINIMAP_E2E_GREP="Workflow-Board" npm run test:e2e` ausführen.
3. Der Fall „legt Feature und Ticket an …“ bricht nach 45 s ab.

## Abnahmekriterien

- [ ] Die Ursache ist bekannt: ein abgefangener Klick wegen der Details über dem Board, eine Folge des `beforeEach` (Größenänderung während des Falls) oder etwas anderes.
- [x] Mit den Schritten zum Nachstellen läuft der Fall durch.
- [x] Bei normaler Fenstergröße läuft der Fall weiterhin durch.

## Comments

- Gefunden am 7. Dezember 2026 unter Windows bei der Prüfung des Fixes `5899467` (1200 × 800 emulieren, Tickets per Tastatur wechseln). Nicht weiter untersucht; die genaue Stelle im Fall ist noch unbekannt.
- Nach `7f83554` (7. Dezember 2026) läuft der Fall mit den Schritten zum Nachstellen unter Windows durch, ebenso die übrigen acht des Blocks. Die Ursache des Timeouts ist weiter offen: Er trat vor `76f7326` auf, liegt also nicht an der ausgeblendeten Spalte Typ. Möglich ist ein einmaliger Ausreißer unter Last. Ein weiterer Lauf mit kleinem Fenster soll zeigen, ob er wiederkommt.
