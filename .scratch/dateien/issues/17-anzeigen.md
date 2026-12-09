---
stage: verify
---

# 17: Anzeigen

**Früher:** `html-vorschau/03`

**What to build:** Die Vorschau zeigt eine HTML-Datei gerendert in einem abgeschotteten Rahmen, mit dem Umschalter „Gerendert / Quelltext“ und der Leiste für Links nach außen. Danach lässt sich `docs/clickdummy.html` in der App bedienen. [spec.md](../specs/html-vorschau.md) 4.2 und 4.3, Plan: [plan.md](../specs/html-vorschau-plan.md).

**Status:** ready-for-agent

**Blocked by:** 15, 16

**Files:**
- Create: `src/renderer/src/preview/html-mode.ts`, `src/renderer/src/preview/html-mode.test.ts`
- Create: `src/renderer/src/components/HtmlView.vue`
- Modify: `src/renderer/src/components/FilePreview.vue`, `src/renderer/index.html`, `src/shared/i18n/de/files.ts`, `src/shared/i18n/en/files.ts`

**Interfaces:**
- Consumes: `FilePreview` mit `frameUrl` und `tooLargeToRender` (01); `api.preview.onLinkRequested`, `PreviewLinkRequest` (02); `PREVIEW_HTML_BYTES` (01).
- Produces:

```ts
// src/renderer/src/preview/html-mode.ts
export type HtmlMode =
  | { show: 'frame'; url: string }
  | { show: 'too-large' }
  | { show: 'source' }
/** Nur für Dateien, die `languageOf` als `html` kennt und deren Vorschau Text ist. */
export function htmlMode(preview: FilePreview | undefined, showSource: boolean): HtmlMode

// HtmlView.vue
defineProps<{ url: string; title: string }>()
```

Neue Texte unter `files.preview`:

| Schlüssel | Deutsch | Englisch |
|---|---|---|
| `frameTitle(name)` | `Gerenderte Seite ${name}` | `Rendered page ${name}` |
| `htmlTooLarge(size)` | `Die Datei ist größer als ${size}.` | `The file is larger than ${size}.` |
| `linkRequest(address)` | `Die Seite möchte ${address} öffnen.` | `The page wants to open ${address}.` |
| `openInBrowser` | `Im Browser öffnen` | `Open in browser` |
| `dismissLink` | `Schließen` | `Dismiss` |

## Schritte

- [x] **1. Tests für `htmlMode`, scheitern lassen.**
  - Text mit `frameUrl: 'u'`, `showSource: false` → `{ show: 'frame', url: 'u' }`; auch wenn `truncated: true` (Datei zwischen 1 und 20 MB).
  - Derselbe Text, `showSource: true` → `{ show: 'source' }`.
  - Text mit `tooLargeToRender: true`, `showSource: false` → `{ show: 'too-large' }`.
  - Text ohne `frameUrl` und ohne `tooLargeToRender` → `{ show: 'source' }`.
  - `undefined`, `image`, `none`, `unavailable` → `{ show: 'source' }`.
  Run: `npx vitest run src/renderer/src/preview/html-mode.test.ts` → FAIL.
- [x] **2. `html-mode.ts` schreiben.** Run → PASS.
- [x] **3. Texte in beide Kataloge.** Run: `npx vitest run tests/lint` → PASS.
- [x] **4. `HtmlView.vue`:** ein `<iframe>` mit `:src="url"`, `:title="title"`, `sandbox="allow-scripts allow-forms"`, `referrerpolicy="no-referrer"`, ohne `allow`. Er füllt seinen Platz (`width: 100%; height: 100%; border: 0; display: block`), Hintergrund `#fff`.
- [x] **5. `FilePreview.vue`:**
  - `isHtml = language === 'html'`. Der Umschalter erscheint für `(isMarkdown || isHtml) && text !== undefined`.
  - `mode = htmlMode(preview, showSource)`, nur wenn `isHtml`.
  - `frame`: `<HtmlView>` statt Code; kein Auftrag an den Arbeits-Thread (`job` gibt `undefined`); der Hinweis „nur der Anfang“ (`truncated`) bleibt aus.
  - `too-large`: der Block „Keine Vorschau“ mit `htmlTooLarge(megabytes(PREVIEW_HTML_BYTES))` und „Im Standardprogramm öffnen“.
  - `source`: wie heute.
  - Der Rahmen braucht die volle Höhe: `.body` rollt bei `frame` nicht selbst (der Rahmen rollt).
  - Leiste: `api.preview.onLinkRequested` anmelden und in `onBeforeUnmount` abmelden. Gilt die Anfrage dieser Hälfte und dieser Datei (`slot === props.half && path === props.path`), merkt sich die Ansicht `address`; eine neue ersetzt die alte. Anzeige als `.banner` über dem Inhalt: Text `linkRequest(address)`, Knopf `openInBrowser` ruft `window.open(address)` und leert die Leiste, Knopf `dismissLink` leert sie. Sie verschwindet auch, wenn die Ansicht auf „Quelltext“ wechselt.
- [x] **6. `src/renderer/index.html`:** an die CSP `; frame-src minimap-preview: http: https:` anhängen (Entscheidung des Nutzers, 9. Dezember 2026; ursprünglich nur `minimap-preview:`). Sonst nichts.
- [x] **7. In der laufenden App prüfen** (`npm run dev`, eine Umgebung mit `docs/clickdummy.html`, etwa dieses Repo). Befunde unter „Comments“ festhalten, sie gehen in Ticket 05 ins ADR:
  - Lädt der Rahmen? Wenn nicht: in `compose.ts` vor `app.whenReady()` `protocol.registerSchemesAsPrivileged([{ scheme: PREVIEW_SCHEME, privileges: { standard: true } }])` ergänzen, erst danach `secure: true`. Nur so viel, wie nötig ist.
  - Lässt sich der Klick-Dummy bedienen (Dialoge, Formulare, Esc im Dummy)?
  - Wechsel „Quelltext“ und zurück; geteilte Ansicht mit derselben Datei in beiden Hälften.
  - Datei von außen ändern: Der Rahmen lädt neu.
  - Konsole der App: keine CSP-Meldung der App-Seite außer denen, die aus der Datei selbst kommen.
- [x] **8. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 03: HTML-Dateien gerendert anzeigen`.

## Acceptance criteria

- [x] `.html` und `.htm` öffnen gerendert, der Umschalter wechselt zum Quelltext und zurück
- [x] `docs/clickdummy.html` lässt sich in der Vorschau bedienen, auch in der geteilten Ansicht
- [x] Eine Änderung der Datei erscheint ohne Zutun
- [x] Eine HTML-Datei über 20 MB zeigt „Keine Vorschau“ mit Grund; ihr Quelltext bleibt lesbar
- [x] Ein Link nach außen zeigt die Leiste; erst der Knopf öffnet den Browser
- [x] Die CSP der App hat nur `frame-src minimap-preview: http: https:` dazubekommen (Entscheidung des Nutzers, 9. Dezember 2026)
- [x] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments

Umgesetzt auf `html-vorschau-17`. `npm run check` und `npm run quality:change -- --base 68f84120` grün (keine neue Meldung).

**Entschieden (Nutzer, 9. Dezember 2026): Weg (a).** Die CSP der App hat jetzt `frame-src minimap-preview: http: https:`, mit Kommentar in `index.html`; `tests/lint/csp-der-app.test.ts` hält sie fest; Spec 4.1/4.5 und Plan sind angepasst. Danach im echten Electron noch einmal geprüft (dieselbe Wegwerf-Probe): Ein Klick auf einen `https`-Link zeigt die Leiste, `shell.openUrl` bleibt ungerufen, bis „Im Browser öffnen“ es genau einmal mit der Adresse ruft; der Rahmen bleibt auf seiner Seite.

Vorgeschichte, wie der Befund vor der Entscheidung lautete: Im echten Electron 45 (Probe über die E2E-Umgebung, siehe unten) gilt mit genau `frame-src minimap-preview:` in der CSP der App:

- Klickt man in der Vorschau einen `https`-Link, sperrt Chromium die Navigation schon an der CSP der einbettenden Seite („Framing 'https://example.org/' violates … frame-src minimap-preview:“). Das geschieht vor dem Navigation-Throttle von Electron, darum feuert `will-frame-navigate` nicht. Der Wächter aus 16 erfährt nichts, die Oberfläche bekommt keine Anfrage. Electron meldet `did-fail-provisional-load` mit `ERR_BLOCKED_BY_CSP` (-30), und der Rahmen zeigt danach eine Fehlerseite statt der Datei, bis die Datei sich ändert oder neu geöffnet wird. Es öffnet sich nichts; dicht ist es, aber die Vorschau ist nach dem Klick leer.
- Gegenprobe mit `frame-src minimap-preview: http: https:` (nur vorübergehend, nicht eingecheckt): `will-frame-navigate` feuert, `frame.url` ist die Adresse des Tickets, der Wächter verhindert die Navigation, der Rahmen bleibt auf seiner Seite, die Leiste erscheint mit der Adresse, und erst „Im Browser öffnen“ ruft `shell.openUrl` genau einmal mit der Adresse (über `openOutside`).
- Wege: (a) `frame-src` um `http: https:` erweitern. Für Skripte wird nichts gelockert, aber dann sperrt nur noch der Wächter (der jeden Unterrahmen des Fensters ohne gültiges Ticket aufhält) statt CSP und Wächter. Widerspricht dem Kriterium „nur `frame-src minimap-preview:`“. (b) CSP lassen und Links über den Klick-Wächter aus 18 führen: Er schreibt einen Link nach außen auf eine Adresse des eigenen Tickets mit dem Ziel als Parameter um, die die CSP der App durchlässt und der Wächter als Anfrage erkennt; `location.assign` aus Skripten bliebe dann ohne Leiste und endete auf der Fehlerseite. (c) Grenze hinnehmen und in 4.4 aufnehmen.

Befunde im echten Electron für das ADR (Ticket 19), mit einer Wegwerf-Probe in `tests/e2e/fake/` (nicht eingecheckt; `MINIMAP_E2E_GREP=… npm run test:e2e -- --stage=fake`), Klick-Dummy als Kopie im Beispielprojekt:

- Das Schema lädt im `iframe sandbox` ohne `registerSchemesAsPrivileged`; `compose.ts` bleibt unverändert. Im Rahmen: `location.origin` ist `null`, `localStorage` wirft, `window.api` gibt es nicht, `window.parent.api` wirft, `fetch` scheitert an der CSP der Antwort. Der Rahmen füllt `.body` (948 × 665 bei 948 × 665).
- `will-frame-navigate` beim ersten Laden: `event.url` ist die Adresse des Tickets, `frame.url` ist `''` (nicht `about:blank`); der Wächter entscheidet nach `event.url` und lässt durch. Nach einem Sprung in der Seite (`#abschnitt`) trägt `frame.url` das Fragment; `linkRequestOf` erkannte das Ticket dann nicht. Behoben in `preview-frame-guard.ts` (Fragment abschneiden), mit Test.
- Formular mit eigenem `submit`-Handler läuft, Sprünge in der Seite gehen. Klick-Dummy: Startseite, „Neue Session“ (Navigation im Dummy), „Mit Optionen“ (Dialog mit Formular), Suche (`showModal`); Esc im Dummy schließt dessen Dialog, die Vorschau bleibt offen. Geteilte Ansicht mit derselben Datei: zwei Tickets, beide Hälften lassen sich unabhängig bedienen.
- Wechsel „Quelltext“ und zurück geht; Änderung von außen: neue Adresse (`?v=2`), der Rahmen zeigt den neuen Inhalt.
- Konsole: Ohne Klick auf einen Link keine CSP-Meldung der App-Seite. Die übrigen Meldungen kommen aus der Datei: `fetch` gesperrt, „Blocked autofocusing on a <textarea> element in a cross-origin subframe“ (Klick-Dummy) und „Unrecognized Content-Security-Policy directive 'webrtc'“.
- **WebRTC (Spec 4.5, für 19):** Electron 45 kennt `webrtc 'block'` nicht und übergeht es; `new RTCPeerConnection({ iceServers: [{ urls: 'stun:…' }] })` entsteht ohne Fehler. Ob Pakete hinausgehen, ist nicht geprüft; die Sperre aus der Spec greift jedenfalls nicht.
- `target="_blank"`: Chromium verwirft den Link („allow-popups permission is not set“), der Hauptprozess erfährt nichts, wie die Spec erwartet (Ticket 18).
- Nicht geprüft: eine Datei mit `while(true){}` (Spec 5, für 19); die Datei über 20 MB nur im Komponententest, nicht in der laufenden App.

Abweichungen vom Ticket:

- Pfade wie im Repo: `components/explorer/HtmlView.vue`; Tests unter `tests/unit/...` (`preview/html-mode.test.ts`, HTML-Fälle in `components/explorer/FilePreview.test.ts`).
- `isHtml` über `isHtmlFile(name)` aus `src/shared/preview-frame.ts` (dieselbe Regel wie im Hauptprozess), nicht `languageOf`: Die Sprachtabelle liegt im Arbeits-Thread und nicht im Einstieg.
- Die Leiste steht in `HtmlView.vue` über dem Rahmen, nicht in `FilePreview.vue`. `HtmlView` lädt per `defineAsyncComponent` erst bei einer HTML-Datei und bekommt dafür zusätzlich `half` und `path`. Beim Wechsel zum Quelltext verschwindet sie mit der Komponente, ebenso ihre Anmeldung an `onLinkRequested`.
- „Im Browser öffnen“ ruft `api.app.openExternal({ url })` statt `window.open`: Das ist der bestehende Weg über `openOutside` (Prüfung der Adresse, Drosselung), den Spec 4.3 nennt.
- `HtmlMode` ist nicht exportiert (fallow: ungenutzter Typ).
- `nothingOf` bekommt `htmlLimit` für den Grund „zu groß“; das Feld `isMarkdown` von `showsModeSwitch` heißt jetzt `rendersText` (Markdown oder HTML). Der Hinweis „nur der Anfang“ bleibt auch bei „zu groß“ aus, er erscheint erst im Quelltext.
- Weiß des Rahmens als Variable `--page-paper` in `App.vue`; `tests/lint/gestaltung.test.ts` verbietet feste Farben außerhalb.
- **Einstiegsbudget angehoben:** `scripts/quality/entry-budget.json` `eagerBytes` 1198667 → 1202700 (Obergrenze 1262835, gemessen 1262815). Die Grenze war vorher fast erreicht (16 kürzte dafür Kommentare um 81 Bytes); schon die neuen Texte in beiden Katalogen, `htmlMode` und die Regel `isHtmlFile` brauchen mehr. Rahmen und Leiste laden nach und zählen nicht mit.
- Commit-Text nach Vorgabe `dateien/17: …`.
