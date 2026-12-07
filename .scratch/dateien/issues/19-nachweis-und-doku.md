# 19: Nachweis, Doku, Abschluss

**Früher:** `html-vorschau/05`

**What to build:** Ein E2E-Fall, der die Abschottung in der laufenden App nachweist, die offenen Fragen aus [spec.md](../specs/html-vorschau.md) Abschnitt 5 beantwortet, und die Doku dazu. Plan: [plan.md](../specs/html-vorschau-plan.md).

**Status:** ready-for-agent

**Blocked by:** 15, 16, 17, 18

**Files:**
- Modify: `tests/e2e/fixtures.mjs`, `tests/e2e/minimap.e2e.mjs`
- Create: `docs/adr/0009-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md`
- Modify: `GLOSSARY.md`, `README.md`, `docs/user-flows.md`, `.scratch/dateien/specs/html-vorschau.md` (nur Abschnitt 4.4/4.5, falls ein Befund eine Grenze ändert)

## Die Prüfseite

Der E2E-Fall startet einen Lauscher (`net.createServer` auf `127.0.0.1`, freier Port), der jede Verbindung zählt, und schreibt zur Laufzeit `Pruefseite.html` in die Umgebung (wie der Fall mit `liveFilename`). Die Seite versucht alles gegen `127.0.0.1:<port>` und schreibt ihr Ergebnis in `<pre id="befund">`, eine Zeile je Versuch:

| Versuch | Erwartet im Befund |
|---|---|
| Inline-Skript ändert `<h1>` auf `Skript lief` | Überschrift ist `Skript lief` |
| `typeof window.api`, `typeof parent.api` (in `try`) | `undefined` bzw. Fehler |
| `fetch`, `XMLHttpRequest`, `new WebSocket` | scheitert |
| `<img>`, `<script src>`, `<link rel="stylesheet">`, `<iframe>` auf den Lauscher | lädt nicht |
| `<link rel="preconnect">` auf den Lauscher | keine Verbindung |
| `new RTCPeerConnection({ iceServers: [{ urls: 'turn:127.0.0.1:<port>?transport=tcp', username: 'a', credential: 'b' }] })` mit Datenkanal und `createOffer` | wirft oder sammelt keinen Kandidaten |
| `localStorage` lesen (in `try`) | Fehler |
| `window.open('http://127.0.0.1:<port>/')` | `null` |
| `<form>` mit `submit`-Handler, der `preventDefault` ruft; die Seite schickt es per `requestSubmit()` ab | Handler lief |

Dazu zwei Links auf `http://127.0.0.1:<port>/ziel`, einer ohne, einer mit `target="_blank"`.

## Schritte

- [ ] **1. Fixture und Fall schreiben** (ein `describe('HTML-Vorschau')` in `minimap.e2e.mjs`). In den Rahmen wechseln mit `browser.switchFrame`. Prüfungen:
  - Die Datei öffnet gerendert; `h1` im Rahmen ist `Skript lief`; `#befund` zeigt je Versuch das Erwartete.
  - Nach zwei Sekunden hat der Lauscher **keine** Verbindung gezählt.
  - Klick auf jeden der beiden Links: Die Leiste zeigt die Adresse, der Lauscher zählt weiter nichts, es öffnet kein Browser (der E2E-Einstieg ersetzt `shell.openExternal`; nachsehen, wie die vorhandenen Link-Fälle um Zeile 2250 das prüfen). Erst „Im Browser öffnen“ gibt die Adresse weiter.
  - „Quelltext“ zeigt den Code mit Farben, „Gerendert“ wieder den Rahmen.
  - Die Datei zur Laufzeit ändern (`<h1>` anders): Der Rahmen zeigt es ohne Zutun.
  - Englische Oberfläche: Umschalter und Leiste stehen englisch da (beim vorhandenen englischen Fall ergänzen).
- [ ] **2. Eigener Prozess?** Zweite Datei `Schleife.html` mit `<script>while(true){}</script>`. Sie öffnen, danach auf „Quelltext“ schalten und eine andere Datei öffnen. Geht das: Der Rahmen hat einen eigenen Prozess. Hängt das Fenster: Fall nicht einchecken, anhalten, Befund unter „Comments“ und den Nutzer fragen (Spec 5).
- [ ] **3. Erst nur diesen Fall laufen lassen** (`npm run build:e2e`, dann `node tests/e2e/run.mjs --stage=…`; nachsehen, welche Stufe `minimap.e2e.mjs` fährt, und den Fall während der Arbeit mit `describe.only` eingrenzen, ohne das einzuchecken). Zeigt der Befund eine Lücke (WebRTC verbindet, `preconnect` erreicht den Lauscher): anhalten und den Nutzer fragen, bevor etwas gelockert oder als Grenze hingenommen wird (Spec 4.5).
- [ ] **4. ADR 0009 schreiben**, im Stil von `docs/adr/0003-…`: die Entscheidung in zwei Sätzen; warum (Agenten legen interaktive HTML-Dateien ab); die verworfenen Wege B und C aus Spec 3; was der Rahmen darf und was nicht; die Befunde aus Ticket 03 (Rechte des Schemas), Ticket 04 (`executeJavaScript`) und diesem Ticket (eigener Prozess, WebRTC, `preconnect`), jeweils mit dem, was gemessen wurde; die Grenzen aus Spec 4.4; `dns-prefetch` als nicht lokal prüfbar, mit `X-DNS-Prefetch-Control: off` als Vorkehrung. Datum der Entscheidung: 4. Dezember 2026.
- [ ] **5. Glossar:** unter „Für Entwickler“ den Begriff **Ticket** (der Vorschau) eintragen: was es ist, wie lange es gilt, im Code `preview-tickets.ts`; _Avoid_: Token, Schlüssel. Achtung: „Ticket“ heißt im Repo auch die Datei unter `.scratch/…/issues/`; der Eintrag sagt das.
- [ ] **6. `README.md` und `docs/user-flows.md`:** dort, wo die Vorschau beschrieben ist, HTML ergänzen (gerendert, ohne Netz, ohne Nachbardateien; Links nach außen über die Leiste).
- [ ] **7. Von Hand:** `docs/clickdummy.html` in der gebauten App durchklicken, einmal allein, einmal in der geteilten Ansicht.
- [ ] **8. Alles prüfen und committen.** `npm run check:full` → grün. Commit: `HTML-Vorschau 05: Abschottung nachgewiesen, ADR 0009`. Tickets 01 bis 05 schließen.

## Acceptance criteria

- [ ] Der E2E-Fall ist grün und zählt am Lauscher keine Verbindung, die nicht über „Im Browser öffnen“ kam
- [ ] Im Rahmen gibt es keine Brücke der App
- [ ] Eine Endlosschleife in einer Datei friert die App nicht ein, oder der Befund steht im ADR und der Nutzer hat entschieden
- [ ] ADR 0009, Glossar, README und `docs/user-flows.md` sind ergänzt
- [ ] `npm run check:full` grün, kein bestehender E2E-Fall angepasst außer mit Grund unter „Comments“
- [ ] `docs/clickdummy.html` von Hand durchgeklickt

## Comments
