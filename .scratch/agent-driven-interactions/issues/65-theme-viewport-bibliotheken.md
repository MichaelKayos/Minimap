# 65: Theme, Viewport und Bibliotheksversionen an eigene Seiten

**What to build:** Gib eigenen Seiten über das Gast-SDK Theme und Viewport und halte sie bei Wechseln aktuell; biete Bibliotheksversionen über einen Katalog-Host an.

**Type:** task

**Blocked by:** 11

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Kriterium 2 von Ticket 11 bleibt offen. Das Gast-SDK in `src/shared/interactions/guest-bridge.ts` hat weder `context()` noch `on('theme'|'viewport')`; `src/main/adapters/electron/app-shell.ts` (Zeile 131) setzt das Theme fest auf `dark`; einen Katalog-Host für Bibliotheksversionen gibt es nicht.

## Was zu bauen ist

`context()` liefert Theme, Viewport und Bibliotheksversionen; `on('theme')` und `on('viewport')` melden Wechsel. Der Hauptprozess reicht den Theme-Wechsel der App an den Gast weiter statt fest `dark`. Ein Katalog-Host liefert Bibliotheksversionen aus einer festen Liste.

## Abnahmekriterien

- [ ] Das Gast-SDK bietet `context()` mit Theme, Viewport und Bibliotheksversionen, beschrieben mit Valibot-Schema; Test der Brücke in beide Richtungen.
- [ ] `on('theme')` und `on('viewport')` melden Wechsel an die Seite; Test mit Fake-Gast, auch dass nach dem Abmelden nichts mehr ankommt.
- [ ] `app-shell.ts` setzt das Theme aus der App-Einstellung, nicht fest `dark`; ein Wechsel zwischen hell und dunkel erreicht einen offenen Gast, ohne die Seite neu zu laden.
- [ ] Der Katalog-Host liefert Bibliotheksversionen nur aus der festen Liste; eine fremde Anfrage wird mit Grund abgelehnt, Test.
- [ ] Eine eigene Seite im E2E-Test zeigt nach Theme-Wechsel und Größenänderung den neuen Stand.

## Comments
