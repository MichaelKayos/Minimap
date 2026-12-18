---
stage: verify
---
# 10: `v-html` nur für abgesichertes HTML

**Früher:** `codebase-quality/88`

**What to build:** `vue/no-v-html` aus `eslint-plugin-vue` einschalten und die drei vorhandenen `v-html` prüfen: Ist jedes HTML abgesichert, bevor es ins DOM geht?

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Nebenbefund der Prüfung von `eslint-plugin-obsidianmd`, Welle 4 der [Politur](../../architecture/specs/politur.md)).

## Entwurf

Stand 10.12.: `components/preview/FilePreviewCode.vue:44` und `:58` (Hervorhebung von Code) und `components/preview/MarkdownView.vue:30` (Markdown aus Dateien der Umgebung, `preview/markdown.ts` mit markdown-it). Fremde Dateien sind nicht vertrauenswürdig: Zu klären ist, ob markdown-it mit `html: false` läuft oder Roh-HTML durchlässt, ob Links (`javascript:`) und Bilder abgefangen sind, und ob der Hervorheber nur escapten Text ausgibt. Die Regel ist ein Fehler; jede geprüfte Stelle bekommt eine Ausnahme in der Tabelle mit Begründung (wie `allowed` in `allowedCalls`), kein `eslint-disable`.

## Abnahmekriterien

- [x] Für jede der drei Stellen steht im Ticket, woher das HTML kommt und wie es abgesichert ist (mit Test, der ein `<script>`, ein `onerror=` und einen `javascript:`-Link einspeist).
- [x] `vue/no-v-html` ist ein Fehler in `src/renderer/src`; die geprüften Stellen sind ausdrücklich erlaubt.
- [x] Eine Lücke, falls gefunden, ist geschlossen oder als eigenes Ticket angelegt.

## Comments

- 2026-12-10, angelegt (Koordinator).
- 2026-12-10, in den Plan Politur aufgenommen als Paket 5.14 (Welle 5).
- 2026-12-10, umgesetzt (Agent, Paket 5.14, Branch `pol/codebase-quality-88`). **Ergebnis: keine Lücke gefunden, am Quelltext unter `src/` nichts geändert.**

  **Woher das HTML kommt und wie es abgesichert ist.** Alle drei Stellen bekommen HTML nur aus dem Arbeits-Thread der Vorschau (`preview/run-job.ts`), nie aus einer anderen Quelle.
  - `components/preview/FilePreviewCode.vue:44` und `:58` (bearbeitbar und nur lesend, dasselbe `html`): Code einer Datei, eingefärbt von Shiki (`preview/highlight.ts`, `codeToHtml`). Shiki baut einen HAST-Baum und maskiert jeden Text; von außen kommen nur die Sprache (aus dem Dateinamen, feste Liste) und `--digits` (eine Zahl).
  - `components/preview/MarkdownView.vue:30` (Vorschau, Canvas, Ticket-Brief, Leseansicht): `preview/markdown.ts`. markdown-it läuft mit `html: false`: Roh-HTML im Block und im Text erscheint als Text. Das eingebaute `validateLink` von markdown-it (lehnt `javascript:`, `vbscript:`, `file:`, `data:` außer Bildern ab) bleibt aktiv; zusätzlich behält `link_open` nur `http(s)://` als `href`, und ein `title` aus der Datei fällt weg. `image` lädt nie ein Bild, sondern schreibt einen maskierten Hinweis. Die Sprache hinter dem Zaun geht nicht ins HTML. Eigenschaften aus dem Kopf (`preview/frontmatter.ts`) sind über `escapeHtml` maskiert, Links darin nur `http(s)`. Mermaid zeichnet Pele (`preview/diagram.ts`) mit `images: false` und `linkSchemes: ['http', 'https']`; Pele lehnt Stile mit `url(...)`, `;}` und Tags ab (Parse-Fehler, dann bleibt der Code maskiert stehen) und gibt kein `<style>` aus.

  **Test.** Neu `tests/unit/renderer/src/preview/untrusted-html.test.ts` (Projekt `dom`, 58 Fälle). Er liest das erzeugte HTML als DOM und meldet verbotene Elemente (`script`, `iframe`, `object`, `embed`, `img`, `image`, `foreignObject`, `style`, `link`, `meta`, `base`, `form`, Medien, Eingabefelder außer dem gesperrten Kästchen), jedes `on…`-Attribut, Adressen außer `http(s)://` und `#…` (`href`, `xlink:href`, `src`, `srcset`, `action`, `formaction`, `poster`, `data`) und Stile mit `javascript:`, `expression(` oder `url(` ohne `#`. Eingespeist werden `<script>`, `<img onerror=…>`, `<a href="javascript:…">`, `<iframe>`, `<svg onload=…>` und `style` mit `url(javascript:…)`: in Markdown-Text und -Block, in Eigenschaften (Werte, Schlagworte, Listen, `link: javascript:…`), in einem unlesbaren Kopf, in Code-Blöcken samt Sprache, in Mermaid (Knoten, Kanten, `click … "javascript:…"`, Sequenzdiagramm; beide Diagramme werden wirklich gezeichnet), in Mermaid-Stilen und `%%{init}%%` (`themeCSS`, `fontFamily` mit `</style>`), und als Code in den Sprachen html, xml, markdown, typescript, css und ohne Sprache. Dazu Links: `JaVaScRiPt:`, führende Leerzeichen, `java&#x09;script:`, `vbscript:`, `data:text/html`, Autolink, Referenz-Link, `title` mit Anführungszeichen, Bild mit `" onerror="`. Ein Selbsttest zeigt, dass der Prüfer jede Nutzlast roh als gefährlich erkennt. Die bestehenden Fälle in `render.test.ts` bleiben.

  **Was die CSP abfängt** (`src/renderer/index.html` als `<meta>`, `src/main/adapters/electron/app-protocol.ts` als Kopfzeile, gleiche Direktiven). `default-src 'self'` ohne `'unsafe-inline'` gilt für Skripte: Inline-`<script>`, Ereignis-Attribute (`onerror`, `onload`) und `javascript:`-Adressen liefen nicht (Skripte aus `innerHTML` laufen ohnehin nie). `frame-src 'none'` und `object-src 'none'` sperren `<iframe>`, `<object>`, `<embed>`. `img-src 'self' blob:` sperrt Bilder und `url(...)` aus dem Netz. `form-action 'none'`, `base-uri 'none'`. **Nicht** abgefangen: `style-src 'unsafe-inline'` erlaubt eingeschleustes CSS (ein `<style>` gälte für die ganze Seite und könnte sie verdecken oder umgestalten). Hier schützt allein das Maskieren; der Test verbietet deshalb `<style>` und gefährliche Stile, ohne sich auf die CSP zu stützen.

  **Regel.** `vue/no-v-html` ist ein Fehler für die Oberfläche: neue Zeile `vHtml` in `allowedCalls` (`eslint.config.js`) mit `in: ['src/renderer/**']` (`.vue` gibt es nur unter `src/renderer/src`; ein eigener Ort `src/renderer/src/**` hätte die Zuordnung von `App.vue` verschoben) und den beiden Dateien unter `allowed`. Dafür kann eine Zeile jetzt `rules` tragen (ganze Regeln ohne Meldung, drei Zeilen in `rulesAt` und Vorgaben). Mit `--print-config` vor und nach der Änderung verglichen: Für `App.vue`, `CanvasView.vue`, `markdown.ts`, `terminals.ts` kommt nur `vue/no-v-html: error` dazu, für die zwei erlaubten Dateien ändert sich nichts. Lint-Test `tests/lint/v-html-abgesichert.test.ts`: meldet `v-html` in einer Probe unter `components/`, nicht in den zwei Dateien. Kein `eslint-disable`.

  **Kriterien.** 1: erfüllt, siehe oben und Test. 2: erfüllt (`eslint.config.js`, Lint-Test; `eslint src/renderer/src` 0 Fehler). 3: erfüllt, keine Lücke gefunden; kein neues Paket nötig.

  **Zahlen.** `max-lines`-Warnungen in `src/renderer/src`: 10 vorher, 10 nachher (keine Datei unter `src/` angefasst; die neuen Tests liegen unter 450). `quality:change -- --base feature/fundament`: dead code 0, complexity 0, duplication 0 (eine erste Fassung des Prüfers hatte Komplexität 12, aufgeteilt).

  **Geprüft:** `npm run typecheck`; `vitest --project dom tests/unit/renderer/src/preview/` (185 grün); `vitest --project lint` für den neuen Test und `luecken-der-regeln`, `grenzen`, `schichten-der-oberflaeche`, `fenster-tasten`, `tasten-aus-dem-register`, `kein-zustand-auf-modulebene`, `unterdrueckungen`, `aliase-der-tests` (alle grün); `eslint` auf `src/renderer/src` und die geänderten Dateien. **Nicht geprüft:** `npm run check` und volles `npm run lint` (nach Regel des Plans nicht erlaubt; ein Versuch mit `npm run lint` wurde vom Speicher beendet), E2E; der Test läuft in happy-dom, nicht in Chromium.
- 2026-12-10, Koordinator, Abschluss Welle 5: alle Kriterien erfüllt, keine Lücke gefunden. Hinweis aus dem Ticket: `style-src 'unsafe-inline'` lässt eingeschleustes CSS durch; davor schützt allein das Maskieren. In die Prüfspalte.
