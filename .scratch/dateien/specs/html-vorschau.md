---
title: "HTML-Vorschau: HTML-Dateien gerendert ansehen"
description: "HTML-Dateien erscheinen in der Vorschau gerendert wie im Browser, mit laufenden Skripten und einem Umschalter zum Quelltext."
---

# HTML-Vorschau: HTML-Dateien gerendert ansehen

Stand: 10. Dezember 2026, freigegeben am 4. Dezember 2026; seitdem ergänzt um die Entscheidungen des Nutzers vom 9. und 10. Dezember 2026 (4.1, 4.4, 4.5) und die Nacharbeit nach der Review (4.4: nur die aktuelle Version lädt, Neuladen gedrosselt). Plan: [plan.md](html-vorschau-plan.md). Tickets: [issues/](../issues/).

## 1. Ziel

Eine `.html`- oder `.htm`-Datei der Umgebung erscheint in der Vorschau so, wie ein Browser sie zeigt, mit laufenden Skripten. Wie bei Markdown gibt es den Umschalter „Gerendert / Quelltext“; „Gerendert“ ist der Standard.

**Warum:** KI-Agenten legen immer öfter interaktive HTML-Dateien ab (Berichte, Klick-Dummys, kleine Werkzeuge). In der Regel bringt so eine Datei alles mit: Styles, Skripte und Bilder stehen in ihr. Heute zeigt Minimap davon nur den Quelltext. Der Maßstab ist `docs/clickdummy.html`: Er soll sich in der Vorschau vollständig bedienen lassen.

**Nicht-Ziele**

- Kein Netz. Eine Datei, die ein Skript oder eine Schrift von einem CDN lädt, erscheint ohne diese Teile. Ein Schalter „Netz erlauben“ kann später kommen.
- Keine Nachbardateien. `style.css` oder `bild.png` neben der Datei lädt die Vorschau nicht.
- Kein Werkzeug für Entwickler (Konsole, Elemente untersuchen).
- HTML in Markdown bleibt Text, auch in Nachrichten einer Session. Daran ändert sich nichts.

**Darf nicht passieren**

- Code aus der Datei erreicht die Brücke zum Hauptprozess, die Seite der App oder eine andere Datei.
- Die Content-Security-Policy der App wird für Skripte gelockert.
- Die Datei lädt ohne Zutun des Nutzers etwas aus dem Netz, schickt Daten dorthin oder öffnet etwas im Browser. Wie weit das trägt, steht in 4.5.
- Das Fenster der App navigiert weg, oder eine Datei friert die Oberfläche dauerhaft ein.

## 2. Befund

- `FilePreview.vue` kennt den Umschalter nur für Markdown (`isMarkdown`). HTML läuft als Code mit Farben.
- Markdown wird im Arbeits-Thread zu maskiertem HTML und kommt per `v-html` in die Seite der App. Für echtes HTML geht das nicht: Es liefe in der Seite der App.
- CSP der App (`src/renderer/index.html`): `default-src 'self'`, keine Inline-Skripte, Bilder nur `self` und `blob:`. Ein `iframe` mit `srcdoc`, `blob:` oder `data:` erbt diese Regeln.
- `fromAppWindow` (`src/main/ipc/sender.ts`) lässt Anfragen nur vom Hauptrahmen zu. Ein eingebetteter Rahmen fragt schon heute nie selbst. Das Preload läuft nur im Hauptrahmen.
- `will-navigate` in `windows.ts` schützt nur den Hauptrahmen.
- Die Vorschau liest höchstens 1 MB Text (`PREVIEW_TEXT_BYTES`). Eine HTML-Datei mit eingebetteten Bildern ist schnell größer.
- `session.defaultSession` lehnt Berechtigungen ab (Kamera, Standort, …), auch für einen Rahmen. Ausnahme ist das Schreiben in die Zwischenablage (`src/main/permissions.ts`); der Rahmen bekommt es nicht, solange das `iframe` kein `allow`-Attribut trägt.
- `watchPageHealth` protokolliert eine hängende Seite nur; nachgefragt wird erst, wenn der Prozess der Seite endet.
- `docs/clickdummy.html`: 116 KB, ein Inline-Skript, Formulare mit eigenen `submit`-Handlern, kein Netz, kein `localStorage`.

## 3. Wege

| Weg | Was | Urteil |
|---|---|---|
| **A: `iframe` mit eigenem Protokoll** | Der Hauptprozess liefert die Datei unter einer eigenen Adresse mit eigener CSP; die Vorschau zeigt sie in einem `iframe sandbox`. | **Gewählt** (Entscheidung des Nutzers, 4. Dezember 2026). Eigene Herkunft und eigene Regeln für den Rahmen, die App bleibt streng; der Rahmen liegt normal im Layout. |
| B: `iframe srcdoc` | Der Text direkt in ein `iframe` der Oberfläche. | Verworfen: erbt die CSP der App. Skripte liefen nur, wenn die App Inline-Skripte erlaubte. |
| C: eigene `WebContentsView` | Eigener Prozess und eigene Session für die Vorschau. | Verworfen: liegt als natives Fenster über Dialogen und Menüs, seine Lage müsste von Hand dem Layout folgen. Viel Aufwand für wenig mehr Schutz. |

## 4. Entwurf

### 4.1 Ausliefern

- Ein eigenes Schema, `minimap-preview:`, über `protocol.handle` der Standard-Session. Es bekommt keine Sonderrechte, die es nicht braucht (kein `bypassCSP`, kein `supportFetchAPI`, kein `corsEnabled`).
- Die Adresse nennt keinen Pfad, sondern ein **Ticket**: ein zufälliger, nicht erratbarer Wert, den der Hauptprozess für ein Feld (`PaneId`) eines Fensters und ihre Datei ausstellt. Der Hauptprozess kennt zu jedem Ticket Umgebung und Datei. Ein Ticket gilt, solange dieses Feld diese Datei zeigt; es endet mit dem Wechsel der Datei und mit dem Fenster-Bereich (`WindowScope`).
- `protocol.handle` erfährt nicht, welches Fenster fragt. Der Schutz ist das Ticket selbst: Wer es nicht kennt, bekommt nichts. Eine Bindung an das fragende Fenster gibt es nicht und braucht es nicht.
- Gelesen wird mit denselben Prüfungen wie in `readPreview` (`resolveEntry`, Ziel in der Umgebung, `O_NOFOLLOW`). Unbekanntes Ticket, fehlende Datei oder zu große Datei: Antwort 404 ohne Inhalt.
- Grenze für die gerenderte Ansicht: 20 MB (wie `PREVIEW_IMAGE_BYTES`), unabhängig von der Grenze für Text. Der Quelltext bleibt bei 1 MB mit dem bekannten Hinweis.
- Kopfzeilen der Antwort:
  - `Content-Type: text/html; charset=utf-8`
  - `Content-Security-Policy: sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'`
  - `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `X-DNS-Prefetch-Control: off`
- CSP der App, im `<meta>` und als Kopfzeile des Schemas `app://` (technik/181): nur `frame-src minimap-preview: http: https:` kommt dazu, statt `'none'` (Entscheidung des Nutzers, 9. Dezember 2026). Mit `frame-src minimap-preview:` allein sperrt Chromium einen Link nach außen schon an dieser CSP, bevor `will-frame-navigate` feuert; der Wächter erfährt nichts, und der Rahmen endet auf einer Fehlerseite (Befund in Ticket 17). `http`/`https` lässt die Navigation bis zum Wächter kommen, der sie verhindert. Für Skripte wird nichts gelockert.

### 4.2 Anzeigen

- Eine neue Komponente (Vorschlag: `HtmlView.vue`) zeigt `<iframe sandbox="allow-scripts allow-forms">` mit der Adresse des Tickets, ohne `allow`-Attribut. Nie `allow-same-origin`, `allow-popups`, `allow-modals`, `allow-downloads`, `allow-top-navigation`.
- `FilePreview.vue`: Der Umschalter gilt für Markdown und HTML. Bei HTML ist „Gerendert“ der Rahmen, „Quelltext“ die bisherige Ansicht mit Farben und Zeilennummern.
- Der Rahmen füllt den Inhaltsbereich der Vorschau und rollt selbst. Sein Hintergrund ist weiß wie im Browser, wenn die Datei keinen setzt.
- Die Oberfläche bekommt die Adresse mit dem Inhalt der Vorschau (Vorschlag: ein Feld an `FilePreview` der Art `text`, nur bei `.html`/`.htm`). Ändert sich die Datei, kommt eine neue Adresse, und der Rahmen lädt neu. Die Rollposition geht dabei verloren.
- Ist die Datei für die gerenderte Ansicht zu groß oder kein Text, erscheint „Keine Vorschau“ mit Grund und „Im Standardprogramm öffnen“, wie heute bei Bildern.

### 4.3 Was der Rahmen darf

| Darf | Darf nicht |
|---|---|
| Inline-Skripte, `eval`, Inline-Styles | Skripte, Styles, Bilder, Schriften aus Netz oder Datei |
| Bilder, Medien und Schriften als `data:`/`blob:` | `fetch`, `XMLHttpRequest`, WebSocket, Worker |
| Formulare mit eigenen `submit`-Handlern | Formulare wirklich abschicken |
| Sprünge in der Seite (`#abschnitt`) | Woanders hin navigieren, eingebettete Rahmen |
| | `alert`/`confirm`/`prompt`, Downloads, neue Fenster |
| | `localStorage`, Cookies, IndexedDB (eigene, leere Herkunft: Zugriff wirft einen Fehler) |
| | Brücke der App (`window.api`), Berechtigungen |

- Navigation: Ein neuer Wächter für `will-frame-navigate` lässt einen Unterrahmen nur zu einer Adresse mit gültigem Ticket. Das deckt das erste Laden und das Neuladen durch die App; die Datei kennt nur ihr eigenes Ticket. Alles andere verhindert er. Sprünge innerhalb des Dokuments lösen das Ereignis nicht aus. Die Regel steht ohne Electron in `src/shared/preview-frame.ts` (`frameNavigation`), damit sie sich prüfen lässt; ursprünglich in `window-guards.ts`, nach der Review nach ADR 0015 verschoben.
- Links nach außen: Will der Rahmen zu einer `http`/`https`-Adresse, öffnet die App nichts von selbst. Die Vorschau zeigt eine Leiste über dem Inhalt: „Die Seite möchte *Adresse* öffnen“ mit dem Knopf „Im Browser öffnen“. Erst der Klick öffnet, über den bestehenden Weg (`openOutside`, Prüfung der Adresse, Drosselung). Eine neue Anfrage ersetzt die alte; die Leiste lässt sich schließen und verschwindet mit dem Wechsel der Datei. Höchstens fünf Anfragen je Fenster und zehn Sekunden erreichen die Oberfläche. Alle anderen Ziele verfallen still.
- Links mit `target="_blank"` (so baut sie auch der Klick-Dummy) sollen dieselbe Leiste zeigen. Ohne `allow-popups` verwirft Chromium sie, bevor der Hauptprozess etwas erfährt, und mit `allow-popups` kann `setWindowOpenHandler` den Rahmen nicht von der App unterscheiden. Der Weg ist darum offen (Abschnitt 5). `window.open` aus einem Skript bleibt gesperrt.
- `fromAppWindow` bleibt unverändert die zweite Sperre für die Brücke.

### 4.4 Bekannte Grenzen

- Liegt der Fokus im Rahmen, erreichen Esc und andere Tasten, auf die die Oberfläche selbst hört, die App nicht. Ein Klick außerhalb des Rahmens holt sie zurück. Kürzel aus dem Menü der App wirken weiter.
- Dateien, die `localStorage` ohne Absicherung nutzen, brechen an dieser Stelle ab. Ebenso `history.pushState` mit einem anderen Pfad.
- Dateien mit Teilen vom CDN erscheinen unvollständig. Ausweg: „Im Standardprogramm öffnen“.
- Der Klick-Wächter für `target="_blank"` greift erst nach `did-frame-finish-load`; ein Klick davor geht verloren (Chromium verwirft ihn still). Entscheidung des Nutzers, 10. Dezember 2026.
- Strg+Klick unter macOS ist die Geste fürs Kontextmenü: keine Leiste, nichts öffnet, wie bei einem Rechtsklick. Entscheidung des Nutzers, 10. Dezember 2026.
- Mehr als fünf Link-Anfragen je Fenster in zehn Sekunden verfallen still (4.3). Entscheidung des Nutzers, 10. Dezember 2026.
- Ein Rahmen lädt nur die Version, die die App zuletzt ausgegeben hat (`?v=` an der Adresse), und dieselbe Version höchstens zehnmal in zehn Sekunden; darüber antwortet das Schema 404, und der Rahmen bleibt leer, bis die Datei sich ändert oder das Feld sie neu öffnet. Grund: Eine Seite, die sich selbst neu lädt (`location.reload`, eine eigene Version an der Adresse), läse sonst die Datei (bis 20 MB) ohne Ende neu. Die App lädt eine Version einmal; der Umschalter „Gerendert / Quelltext“ lädt sie je Wechsel erneut.
- WebRTC ist nicht gesperrt: Ein Skript der Datei kann einen STUN- oder TURN-Server seiner Wahl ansprechen und dabei den Inhalt der Datei und die Adresse des Rechners verraten (4.5; Entscheidung des Nutzers, 10. Dezember 2026, Folgeticket 28).

### 4.5 Wie dicht „kein Netz“ ist

Der Rahmen teilt die Session der App. Das Netz sperren darum die CSP der Antwort und der Wächter für die Navigation, nicht eine eigene Session. Navigation nach `http`/`https` hält allein der Wächter auf: Die CSP der App lässt sie für Rahmen durch (4.1, Entscheidung des Nutzers, 9. Dezember 2026). Damit sind zu: Laden von Skripten, Styles, Bildern, Medien und Schriften, `fetch`, `XMLHttpRequest`, WebSocket, Formulare, Navigation, eingebettete Rahmen.

Nicht von der CSP gedeckt und eigens zu prüfen:

- WebRTC: Ein Skript könnte einen eigenen STUN/TURN-Server ansprechen. Dagegen steht `webrtc 'block'` in der CSP. Hält Electron 45 das nicht ein, braucht es eine andere Sperre.
- `<link rel="dns-prefetch">` und `preconnect`: könnten einen Namen auflösen oder eine Verbindung öffnen, ohne etwas zu laden.

Bleibt eine dieser Lücken offen, steht sie mit Begründung im ADR, und der Nutzer entscheidet, ob das reicht. Eine harte Sperre auf Ebene der Session gäbe nur Weg C.

Befund (Ticket 19, gemessen in Electron 45, Einzelheiten in [ADR 0018](../../../docs/adr/0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md)):

- `preconnect` erreicht den Lauscher nicht. `dns-prefetch` löst im Netzprotokoll keinen Namen auf, auch ohne `X-DNS-Prefetch-Control: off`; eine Gegenprobe mit Auflösung fehlt.
- **WebRTC ist offen:** Electron 45 kennt `webrtc 'block'` nicht. Aus dem Rahmen kommen ein STUN-Paket über UDP und eine TURN-Verbindung über TCP am Lauscher an. Die Richtlinie für WebRTC-Adressen allein hält TURN über TCP nicht auf; zusammen mit einem toten Proxy für die Standard-Session blieb an einer Adresse im lokalen Netz alles aus. Entscheidung des Nutzers, 10. Dezember 2026: als bekannte Grenze hingenommen (4.4); eine saubere Sperre sucht [Ticket 33](../issues/33-webrtc-in-der-html-vorschau-sperren.md). Geprüft und verworfen: `setWebRTCIPHandlingPolicy('default_public_interface_only')` (STUN aus, TURN über TCP kommt an), `'disable_non_proxied_udp'` allein (TURN über TCP kommt an), dieselbe Richtlinie mit totem Proxy für die Standard-Session (an einer Adresse im lokalen Netz kommt nichts an, an `127.0.0.1` TURN trotzdem; der Proxy gälte für die ganze Session), ein vorgesetztes Skript ohne `RTCPeerConnection` (ein `iframe srcdoc` hat sein eigenes).

## 5. Vom Umsetzenden zu klären

- Ob das Schema als `standard`/`secure` angemeldet werden muss, damit Electron 45 den Rahmen lädt und ihm eine eigene Herkunft gibt. So wenig Rechte wie möglich.
- Ob der Rahmen in einem eigenen Prozess läuft. Prüfung: eine Datei mit `while(true){}`. Bleibt die App bedienbar, ist es gut. Wenn nicht, hängt das ganze Fenster, und heute fängt das nichts ab: Befund im ADR festhalten und mit dem Nutzer klären.
- Wie ein Link mit `target="_blank"` zur Leiste kommt. Erster Versuch: Der Hauptprozess setzt nach dem Laden über `WebFrameMain.executeJavaScript` einen Klick-Wächter in den Rahmen, der so einen Link im selben Rahmen öffnet; dann greift der Wächter für die Navigation. Die Datei selbst bleibt unverändert (ein Skript vor dem `<!doctype>` schaltete in den Quirks-Modus). Geht es nicht sauber: Grenze in 4.4 und Rückfrage beim Nutzer.
- Ob `webrtc 'block'` und die Sperre von `dns-prefetch`/`preconnect` in Electron 45 greifen (4.5).
- Wie das Ticket zur Oberfläche kommt (Feld am Inhalt oder eigene Anfrage) und ob bei einer Änderung ein neues Ticket oder eine Versionsnummer an der Adresse steht.
- Namen der Komponente, der Texte im Katalog (`de`/`en`) und des Begriffs im Glossar.

## 6. Prüfung

- Unit: Regel für die Navigation der Rahmen; Kopfzeilen der Antwort; Tickets (unbekannt, abgelaufen nach Wechsel der Datei, beendet mit dem Fenster-Bereich); Grenze von 20 MB; Datei außerhalb der Umgebung.
- E2E (ein Fall, am Ende): Eine HTML-Datei aus den Fixtures öffnet gerendert; ihr Skript hat den Inhalt verändert; im Rahmen gibt es kein `window.api`; ein `fetch` scheitert; WebRTC prüft der Fall nicht, es ist eine bekannte Grenze (4.4, Entscheidung des Nutzers, 10. Dezember 2026); ein Link nach außen, mit und ohne `target="_blank"`, zeigt die Leiste und öffnet nichts; „Quelltext“ zeigt den Code; eine Änderung der Datei erscheint ohne Zutun.
- Von Hand: `docs/clickdummy.html` lässt sich in der Vorschau durchklicken, auch in der geteilten Ansicht.

## 7. Doku

- ADR 0018 (0009 war schon vergeben): „HTML-Vorschau führt Skripte in einem abgeschotteten Rahmen aus“, mit den verworfenen Wegen und den Grenzen aus 4.4.
- `GLOSSARY.md`: Begriff für das Ticket der Vorschau, falls er im Code bleibt.
- `README.md` und `docs/user-flows.md`, wo sie die Vorschau beschreiben.
