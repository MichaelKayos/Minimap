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

- [x] **1. Fixture und Fall schreiben** (ein `describe('HTML-Vorschau')` in `minimap.e2e.mjs`). In den Rahmen wechseln mit `browser.switchFrame`. Prüfungen:
  - Die Datei öffnet gerendert; `h1` im Rahmen ist `Skript lief`; `#befund` zeigt je Versuch das Erwartete.
  - Nach zwei Sekunden hat der Lauscher **keine** Verbindung gezählt.
  - Klick auf jeden der beiden Links: Die Leiste zeigt die Adresse, der Lauscher zählt weiter nichts, es öffnet kein Browser (der E2E-Einstieg ersetzt `shell.openExternal`; nachsehen, wie die vorhandenen Link-Fälle um Zeile 2250 das prüfen). Erst „Im Browser öffnen“ gibt die Adresse weiter.
  - „Quelltext“ zeigt den Code mit Farben, „Gerendert“ wieder den Rahmen.
  - Die Datei zur Laufzeit ändern (`<h1>` anders): Der Rahmen zeigt es ohne Zutun.
  - Englische Oberfläche: Umschalter und Leiste stehen englisch da (beim vorhandenen englischen Fall ergänzen).
- [x] **2. Eigener Prozess?** Zweite Datei `Schleife.html` mit `<script>while(true){}</script>`. Sie öffnen, danach auf „Quelltext“ schalten und eine andere Datei öffnen. Geht das: Der Rahmen hat einen eigenen Prozess. Hängt das Fenster: Fall nicht einchecken, anhalten, Befund unter „Comments“ und den Nutzer fragen (Spec 5).
- [x] **3. Erst nur diesen Fall laufen lassen** (`npm run build:e2e`, dann `node tests/e2e/run.mjs --stage=…`; nachsehen, welche Stufe `minimap.e2e.mjs` fährt, und den Fall während der Arbeit mit `describe.only` eingrenzen, ohne das einzuchecken). Zeigt der Befund eine Lücke (WebRTC verbindet, `preconnect` erreicht den Lauscher): anhalten und den Nutzer fragen, bevor etwas gelockert oder als Grenze hingenommen wird (Spec 4.5).
- [x] **4. ADR 0009 schreiben**, im Stil von `docs/adr/0003-…`: die Entscheidung in zwei Sätzen; warum (Agenten legen interaktive HTML-Dateien ab); die verworfenen Wege B und C aus Spec 3; was der Rahmen darf und was nicht; die Befunde aus Ticket 03 (Rechte des Schemas), Ticket 04 (`executeJavaScript`) und diesem Ticket (eigener Prozess, WebRTC, `preconnect`), jeweils mit dem, was gemessen wurde; die Grenzen aus Spec 4.4; `dns-prefetch` als nicht lokal prüfbar, mit `X-DNS-Prefetch-Control: off` als Vorkehrung. Datum der Entscheidung: 4. Dezember 2026.
- [x] **5. Glossar:** unter „Für Entwickler“ den Begriff **Ticket** (der Vorschau) eintragen: was es ist, wie lange es gilt, im Code `preview-tickets.ts`; _Avoid_: Token, Schlüssel. Achtung: „Ticket“ heißt im Repo auch die Datei unter `.scratch/…/issues/`; der Eintrag sagt das.
- [x] **6. `README.md` und `docs/user-flows.md`:** dort, wo die Vorschau beschrieben ist, HTML ergänzen (gerendert, ohne Netz, ohne Nachbardateien; Links nach außen über die Leiste).
- [ ] **7. Von Hand:** `docs/clickdummy.html` in der gebauten App durchklicken, einmal allein, einmal in der geteilten Ansicht.
- [ ] **8. Alles prüfen und committen.** `npm run check:full` → grün. Commit: `HTML-Vorschau 05: Abschottung nachgewiesen, ADR 0009`. Tickets 01 bis 05 schließen.

## Acceptance criteria

- [x] Der E2E-Fall ist grün und zählt am Lauscher keine Verbindung, die nicht über „Im Browser öffnen“ kam
- [x] Im Rahmen gibt es keine Brücke der App
- [x] Eine Endlosschleife in einer Datei friert die App nicht ein, oder der Befund steht im ADR und der Nutzer hat entschieden
- [x] ADR 0009, Glossar, README und `docs/user-flows.md` sind ergänzt
- [ ] `npm run check:full` grün, kein bestehender E2E-Fall angepasst außer mit Grund unter „Comments“
- [ ] `docs/clickdummy.html` von Hand durchgeklickt

## Comments

Umgesetzt auf `html-vorschau-19`. `npm run check` und `npm run quality:change -- --base 68f84120` grün (keine neue Meldung). E2E: siehe „E2E-Läufe“ unten. `npm run check:full` nicht gelaufen (Vorgabe für diesen Lauf: nur auf Anfrage), darum das Kriterium offen.

**Offen, Entscheidung des Nutzers nötig: WebRTC erreicht das Netz (Spec 4.5).** Electron 45 kennt `webrtc 'block'` nicht. Aus dem Rahmen kommen nach `setLocalDescription` ein STUN-Paket über UDP und eine TURN-Verbindung über TCP (mit STUN-Anfrage) am Lauscher an. Eine Datei kann so ohne Zutun einen Server ihrer Wahl ansprechen und ihren eigenen Inhalt sowie die Adresse des Rechners verraten; andere Dateien, App und Brücke bleiben zu. Geprüfte Sperren (Wegwerf-Probe, nicht eingecheckt):
- `setWebRTCIPHandlingPolicy('default_public_interface_only')`: STUN aus, TURN über TCP kommt an.
- `'disable_non_proxied_udp'` allein: TURN über TCP kommt an.
- `'disable_non_proxied_udp'` plus toter Proxy für die Standard-Session (`socks5://127.0.0.1:9`): an einer Adresse im lokalen Netz kommt nichts an; an `127.0.0.1` kommt TURN trotzdem an (Chromium leitet Loopback am Proxy vorbei; `proxyBypassRules: '<-loopback>'` ungeprüft). Nachteil: Der Proxy gilt für alles, was die Standard-Session lädt. Die App lädt heute nichts aus dem Netz über die Session (kein `net.fetch`, kein Updater), aber jede künftige Funktion, die das tut, wäre betroffen.
- Ein vorgesetztes Skript, das `RTCPeerConnection` entfernt, reicht nicht: Ein `iframe srcdoc` in der Datei hat sein eigenes.
Der Fall steht als `test.fixme('WebRTC aus dem Rahmen erreicht keinen STUN- oder TURN-Server', …)` in `tests/e2e/fake/23-html-vorschau.e2e.mjs` (ohne `fixme` rot, geprüft). Nach der Entscheidung: Sperre bauen und `fixme` entfernen, oder die Lücke als Grenze in Spec 4.4 übernehmen und den Fall streichen. Bis dahin bleibt das erste Kriterium offen.

Befunde (alle in ADR 0018):
- **Eigener Prozess:** ja. Der Rahmen hat einen anderen `osProcessId` als die Seite der App (`webFrameMain.framesInSubtree`). Mit `while (true) {}` bleibt die App bedienbar: „Quelltext“ und eine andere Datei öffnen gehen sofort (E2E-Fall „eine Endlosschleife …“).
- **`preconnect`:** erreicht den Lauscher nicht (eigener Lauscher nur dafür).
- **`dns-prefetch`:** Im Netzprotokoll (`netLog`, `captureMode: 'everything'`) keine Auflösung des Namens, auch nicht in einer Probe ohne `X-DNS-Prefetch-Control: off`. Ob Chromium im Rahmen überhaupt vorab auflöst, ist damit nicht gezeigt (Gegenprobe mit Auflösung fehlt). Die Kopfzeile bleibt.
- **`srcdoc`:** Ein eingebetteter Rahmen mit `srcdoc` läuft (der Wächter für `will-frame-navigate` hält ihn nicht auf), erbt aber CSP und Sandbox: `fetch` scheitert, Herkunft `null`. Spec 4.3 nennt „eingebettete Rahmen“ unter „darf nicht“; gemeint ist Laden von außen, das ist zu. Im E2E-Fall geprüft.
- **Über 20 MB** in der laufenden App: „Keine Vorschau“, „Die Datei ist größer als 20 MB.“, kein Rahmen; „Quelltext“ zeigt den Anfang mit Hinweis (E2E-Fall).
- Links: ohne Ziel, mit `target="_blank"` und nach einem Sprung in der Seite (`#abschnitt`) zeigen die Leiste; der Lauscher zählt nichts, `shell.openUrl` bleibt ungerufen, bis „Im Browser öffnen“ es genau einmal mit der Adresse ruft.

Abweichungen:
- **ADR-Nummer 0016 statt 0009:** 0009 bis 0015 sind vergeben. Spec 7 und Plan nennen jetzt 0016.
- **E2E-Datei:** Der Fall steht in `tests/e2e/fake/23-html-vorschau.e2e.mjs` (Playwright, Rahmen über `contentFrame()`), nicht in `minimap.e2e.mjs`/`fixtures.mjs` mit `browser.switchFrame`, die es so nicht mehr gibt. Die Prüfseite entsteht zur Laufzeit. Dazu zwei eigene Fälle: Endlosschleife und Datei über 20 MB.
- **Befund im Rahmen:** Für das Stylesheet zählt sein `error`-Ereignis (`link.sheet` ist auch bei gesperrtem Laden gesetzt). Die WebRTC-Probe steht nicht im Hauptfall, sondern im eigenen `fixme`-Fall; „kein Kandidat“ ist kein Maß (die Lauscher antworten nicht), gezählt wird am Lauscher.
- **Englischer Fall:** `tests/e2e/sprache/englisch.e2e.mjs` am Ende ergänzt (Umschalter „Rendered“/„Source“, Leiste „The page wants to open …“, „Open in browser“, „Dismiss“), wie das Ticket es vorsieht.
- **Spec:** neben 4.4/4.5 auch Abschnitt 7 (ADR-Nummer). 4.4 nennt jetzt die Grenzen aus 18 (Klick vor `did-frame-finish-load`, Strg+Klick unter macOS, Drosselung).
- Commit-Text nach Vorgabe `dateien/19: …`; Tickets 15 bis 18 nicht geschlossen (liegen zur Prüfung).

Nicht erledigt:
- Schritt 7 (`docs/clickdummy.html` von Hand, allein und geteilt): braucht einen Menschen. Ticket 17 hat den Klick-Dummy in einer Probe automatisch durchgeklickt, auch geteilt; „von Hand“ steht aus.
- Schritt 8 / `npm run check:full`: nicht gelaufen (siehe oben).

E2E-Läufe (macOS, 9. Dezember 2026, abends):
- Die neuen Fälle (`23-html-vorschau.e2e.mjs`: Prüfseite, Endlosschleife, über 20 MB) sind einzeln und im vollen Lauf grün; der WebRTC-Fall ist `fixme` (übersprungen). Stufe `englisch` mit der Ergänzung grün.
- `MINIMAP_E2E_GREP` „Datei“ (29 bestanden, 3 übersprungen), „Explorer“ (4 bestanden), „Vorschau“ (5 bestanden, 1 gescheitert: „Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau“; einzeln danach grün).
- **Voller Lauf `npm run test:e2e` nicht grün**, zweimal: Stufe `fake` 101 bestanden / 5 gescheitert bzw. 99 / 7, danach bricht `run.mjs` ab (Stufen `real`, `sprache`, `englisch` liefen im vollen Lauf nicht). Gescheitert sind nur Fälle in Dateien, die dieses Ticket nicht ändert, und in beiden Läufen andere: Lauf 1 `02` „lässt die Stelle stehen …“ und als Folge `09` „genau eine Zeile start“ (nach dem Neustart des Workers zwei Zeilen); Lauf 2 `01` Erster Start, `05` „weniger Bewegung“, `07` „Neu verbinden“, `09` (Folge), `17` viele Subagents, `22` zweimal, mit Fehlern wie „Es wurde kein neues Fenster geöffnet“, „Target page … has been closed“ und Fällen von 7,5 bzw. 13,9 Minuten. Das spricht für die Umgebung (Rechner unbeaufsichtigt, vermutlich Anzeige aus) statt für diese Änderung; nachgeprüft ist das nicht. In Lauf 1 scheiterten zudem die drei neuen Fälle, weil `22-session-baum` die Seitenleiste auf „Sessions“ ließ; behoben (`openFile` wählt erst den Reiter „Explorer“).


Nach dem Merge von `html-vorschau` (5c76463b, nichts Neues, „Already up to date“): `npm run check` zweimal rot, beide Male nur Unit-Tests mit Zeitgrenzen (Lauf 1: 5 Komponententests mit je ~1011 s Laufzeit; Lauf 2: 11 andere, Datei-Wächter, PTY-Konformität, Lint-Tests mit `Test timed out`). Der Rechner ging in der Nacht laut `pmset -g log` wiederholt in den Ruhezustand (DarkWake); derselbe Stand war vor dem Commit grün. Nachzuholen an einem wachen Rechner.

**Entscheidung des Nutzers, 10. Dezember 2026: WebRTC bleibt als bekannte Grenze, mit Folgeticket.** Eingetragen in Spec 4.4/4.5 und ADR 0018 (mit Gründen und den geprüften Varianten: IP-Richtlinie, toter Proxy, vorgesetztes Skript). Der `test.fixme`-Fall zu WebRTC und seine Lauscher für TURN/STUN sind entfernt; der E2E-Fall prüft WebRTC nicht und sagt das im Kommentar. Folgeticket für eine saubere Sperre: [33](33-webrtc-in-der-html-vorschau-sperren.md) (`needs-triage`). Damit ist das erste Kriterium erfüllt: Der Fall zählt an seinen Lauschern (Netz, `preconnect`) keine Verbindung, die nicht über „Im Browser öffnen“ kam; WebRTC ist die benannte Ausnahme.

Nachlauf am 10. Dezember 2026 (Rechner wach gehalten mit `caffeinate -di`): `npm run check` grün (5411 bestanden), `npm run quality:change -- --base 68f84120` grün, `npm run build:e2e` und Stufe `fake` grün (106 bestanden, 6 übersprungen), Stufe `englisch` grün. Die roten Läufe von vorher gingen damit auf den schlafenden Rechner zurück. Stufen `real` und `sprache` sowie `npm run check:full` nicht gelaufen (nur auf Anfrage), darum das Kriterium zu `check:full` offen.

Offen für den Nutzer: `docs/clickdummy.html` von Hand durchklicken, allein und in der geteilten Ansicht (Schritt 7, letztes Kriterium). Solange das und `check:full` offen sind, bleibt das Ticket in seiner Spalte.


**Nacharbeit nach der Review (10. Dezember 2026, Zweig `html-vorschau-review`).** Behoben:
- **P5:** `LINK_GUARD_SCRIPT` endet mit `void 0` und fängt, was die Seite wirft; ein überschriebenes `addEventListener` trägt so weder Wert noch Fehler in den Hauptprozess, das Ergebnis von `executeJavaScript` wird verworfen (Tests mit `node:vm`). Hinweis: Überschreibt die Seite `addEventListener`, `closest` oder `location.assign` oder hält sie den Klick vorher an, schaltet sie nur den Klick-Wächter für sich selbst ab; jede Navigation hält weiter der Wächter für `will-frame-navigate` auf (ADR 0018).
- **P6:** Das Ticket kennt seine aktuelle Version (`nextUrl`). Navigieren und Laden geht nur zu ihr, dieselbe Version lädt höchstens zehnmal in zehn Sekunden (`LOADS_PER_VERSION`), sonst 404. Als Grenze in Spec 4.4 und ADR 0018 (keine Nutzerentscheidung).
- **S1:** `AppShell.handleScheme` liefert `SchemeResponse` (`status`, `headers`, `body: Uint8Array`); die `Response` baut der Electron-Adapter.
- **S2/S8:** `frameNavigation`, `linkRequestOf`, `framed`, `opensElsewhere` und `externalUrl` liegen in `src/shared` (`preview-frame.ts`, `external-url.ts`); `preview-frame.ts` in `main` liefert nur noch aus. Der Versionszähler steckt jetzt im Ticket (Zustand, bleibt im Hauptprozess). `isHtmlFile` liegt in `shared/explorer.ts`, damit der Einstieg der Oberfläche im Budget bleibt.
- **S3:** Zufall über einen Parameter von `createPreviewTickets` (Vorgabe Web Crypto, kein `node:crypto`).
- **S4/S5:** Gebrandeter Typ `PreviewTicket`; eine Stelle liest Ticket und Version aus der Adresse (`frameAddressOf`, Fragment immer abgeschnitten); `targetOf`, `isCurrent` und `load` der Tickets nehmen die Adresse.
- **S6:** `showPreview` nimmt ein Objekt.
- **S7:** `htmlMode` (berechnet) und `htmlModeOf` (Funktion) in `FilePreview.vue`; die Prop von `HtmlView` heißt `previewSlot`, nicht `slot`: `slot` als Attribut verbietet `vue/no-deprecated-slot-attribute`.
- **S9:** `htmlLimit` entfällt; `nothingOf` nimmt `htmlTooLarge` wie die Prop. `tooLargeToRender` (Vertrag) und `show: 'too-large'` (Ansicht) bleiben: zwei Ebenen, kein Umweg.
- **S10:** Verweis auf Plan, „Worauf die Review achtet“, Punkt 5.
- **P1, P4, P7:** Spec 6 nennt WebRTC als nicht geprüfte bekannte Grenze; die drei Grenzen aus 18 in Spec 4.4 und ADR 0018 als Entscheidung des Nutzers vom 10. Dezember 2026; Stand der Spec auf 10. Dezember 2026.

Nicht geändert: **S11** (`--page-paper` in `DESIGN.md`): Die Palette dort führt nur Farben der Oberfläche, auch `--checker-*` und `--logo-*` stehen nicht darin. P2, P3 laut Review nicht zu tun.

Läufe (macOS, `caffeinate -di`): `npm run check` grün (5422 bestanden), `npm run quality:change -- --base 68f84120` ohne Befund, `MINIMAP_E2E_GREP="HTML-Vorschau" npm run test:e2e -- --stage=fake` grün (3 Fälle), Stufe `englisch` grün.

**10. Dezember 2026, Merge von `feature/new-areas-codebase-quality-session-templates` (PR 27):** Die Basis hatte den Hauptprozess umgebaut. Was sich für die Vorschau ändert:

- **Wächter:** `guardPreviewFrames` hängt jetzt wie `guardEveryPage` an `web-contents-created` und gilt so für jede Seite (technik/182), nicht mehr nur für Fenster aus `createWindows`. Den geladenen Rahmen liefert der Port (`AppShell.frameOf`).
- **CSP der App:** Die Basis hatte `frame-src 'none'` gesetzt, im `<meta>` und als Kopfzeile von `app://` (technik/181). Beide tragen jetzt `frame-src minimap-preview: http: https:` nach der Entscheidung vom 9. Dezember; `object-src 'none'` bleibt.
- **Felder statt Hälften:** Ein Ticket gilt für ein Feld (`PaneId`) und endet auch, wenn das Feld schließt.
- **Nummern:** Das ADR heißt jetzt 0018, das Folgeticket zu WebRTC 33; 0016 und 28 waren in der Basis schon vergeben.
