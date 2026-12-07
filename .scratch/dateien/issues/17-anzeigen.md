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

- [ ] **1. Tests für `htmlMode`, scheitern lassen.**
  - Text mit `frameUrl: 'u'`, `showSource: false` → `{ show: 'frame', url: 'u' }`; auch wenn `truncated: true` (Datei zwischen 1 und 20 MB).
  - Derselbe Text, `showSource: true` → `{ show: 'source' }`.
  - Text mit `tooLargeToRender: true`, `showSource: false` → `{ show: 'too-large' }`.
  - Text ohne `frameUrl` und ohne `tooLargeToRender` → `{ show: 'source' }`.
  - `undefined`, `image`, `none`, `unavailable` → `{ show: 'source' }`.
  Run: `npx vitest run src/renderer/src/preview/html-mode.test.ts` → FAIL.
- [ ] **2. `html-mode.ts` schreiben.** Run → PASS.
- [ ] **3. Texte in beide Kataloge.** Run: `npx vitest run tests/lint` → PASS.
- [ ] **4. `HtmlView.vue`:** ein `<iframe>` mit `:src="url"`, `:title="title"`, `sandbox="allow-scripts allow-forms"`, `referrerpolicy="no-referrer"`, ohne `allow`. Er füllt seinen Platz (`width: 100%; height: 100%; border: 0; display: block`), Hintergrund `#fff`.
- [ ] **5. `FilePreview.vue`:**
  - `isHtml = language === 'html'`. Der Umschalter erscheint für `(isMarkdown || isHtml) && text !== undefined`.
  - `mode = htmlMode(preview, showSource)`, nur wenn `isHtml`.
  - `frame`: `<HtmlView>` statt Code; kein Auftrag an den Arbeits-Thread (`job` gibt `undefined`); der Hinweis „nur der Anfang“ (`truncated`) bleibt aus.
  - `too-large`: der Block „Keine Vorschau“ mit `htmlTooLarge(megabytes(PREVIEW_HTML_BYTES))` und „Im Standardprogramm öffnen“.
  - `source`: wie heute.
  - Der Rahmen braucht die volle Höhe: `.body` rollt bei `frame` nicht selbst (der Rahmen rollt).
  - Leiste: `api.preview.onLinkRequested` anmelden und in `onBeforeUnmount` abmelden. Gilt die Anfrage dieser Hälfte und dieser Datei (`slot === props.half && path === props.path`), merkt sich die Ansicht `address`; eine neue ersetzt die alte. Anzeige als `.banner` über dem Inhalt: Text `linkRequest(address)`, Knopf `openInBrowser` ruft `window.open(address)` und leert die Leiste, Knopf `dismissLink` leert sie. Sie verschwindet auch, wenn die Ansicht auf „Quelltext“ wechselt.
- [ ] **6. `src/renderer/index.html`:** an die CSP `; frame-src minimap-preview:` anhängen. Sonst nichts.
- [ ] **7. In der laufenden App prüfen** (`npm run dev`, eine Umgebung mit `docs/clickdummy.html`, etwa dieses Repo). Befunde unter „Comments“ festhalten, sie gehen in Ticket 05 ins ADR:
  - Lädt der Rahmen? Wenn nicht: in `compose.ts` vor `app.whenReady()` `protocol.registerSchemesAsPrivileged([{ scheme: PREVIEW_SCHEME, privileges: { standard: true } }])` ergänzen, erst danach `secure: true`. Nur so viel, wie nötig ist.
  - Lässt sich der Klick-Dummy bedienen (Dialoge, Formulare, Esc im Dummy)?
  - Wechsel „Quelltext“ und zurück; geteilte Ansicht mit derselben Datei in beiden Hälften.
  - Datei von außen ändern: Der Rahmen lädt neu.
  - Konsole der App: keine CSP-Meldung der App-Seite außer denen, die aus der Datei selbst kommen.
- [ ] **8. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 03: HTML-Dateien gerendert anzeigen`.

## Acceptance criteria

- [ ] `.html` und `.htm` öffnen gerendert, der Umschalter wechselt zum Quelltext und zurück
- [ ] `docs/clickdummy.html` lässt sich in der Vorschau bedienen, auch in der geteilten Ansicht
- [ ] Eine Änderung der Datei erscheint ohne Zutun
- [ ] Eine HTML-Datei über 20 MB zeigt „Keine Vorschau“ mit Grund; ihr Quelltext bleibt lesbar
- [ ] Ein Link nach außen zeigt die Leiste; erst der Knopf öffnet den Browser
- [ ] Die CSP der App hat nur `frame-src minimap-preview:` dazubekommen
- [ ] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments
