---
stage: verify
---
# 189: `style-src 'unsafe-inline'` entfernen oder begründen

**What to build:** Messen, wer Inline-Stile braucht, und die Erlaubnis `'unsafe-inline'` in `style-src` durch Hashes, Nonces oder Klassen ersetzen; geht das nicht, steht der Grund im Ticket und am CSP.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.9, Größe M, Modell `opus`.

## Entwurf

Bezug: Entscheidung 15 im Gespräch nach Welle 5; [codebase-quality/88](../../codebase-quality/issues/88-v-html-pruefen.md) (heute schützt gegen eingeschleustes CSS nur das Maskieren); [technik/181](181-app-schema-statt-file.md) (CSP als Kopfzeile).

**Heute** (auf `4a1d3d96`): `'unsafe-inline'` steht zweimal: in der Kopfzeile der Antwort von `app://` (`src/main/adapters/electron/app-protocol.ts:30`) und im `<meta>` von `src/renderer/index.html:7`. Mögliche Nutzer von Inline-Stilen: Vue-Bindungen `:style` (32 Stellen in `.vue` unter `src/renderer/src`), xterm.js (`@xterm/xterm` 6.0.0 mit `addon-webgl`), Shiki 4.6.1 (Farben im Code als `style`), Pele 1.13.0 (Diagramme in der Vorschau). Wichtig für die Messung: `'unsafe-inline'` deckt `<style>`-Elemente und `style`-Attribute; Stile, die über CSSOM gesetzt werden (`el.style.x = …`, so setzt Vue `:style`), fallen nicht darunter.

**Was:**
- Messen: die App mit `style-src 'self'` ohne `'unsafe-inline'` bauen und Verstöße zählen (Konsole bzw. `securitypolicyviolation`), je Quelle: Vue, xterm.js, Shiki, Pele, eigene `<style>` aus Vite. Ergebnis als Tabelle im Ticket.
- Je Quelle ersetzen, wo möglich: Hashes für feste `<style>`-Blöcke, Nonces über `app://`, Klassen statt Attribut-Stilen.
- Bleibt eine Quelle, die nur mit `'unsafe-inline'` geht, bleibt die Erlaubnis; der Grund steht als Kommentar an beiden CSP-Stellen.
- Braucht das Paket eine neue Abhängigkeit, läuft es allein (Regel der Welle).

## Abnahmekriterien

- [x] Die Messung je Quelle steht im Ticket (Verstöße ohne `'unsafe-inline'`, mit Stand und System).
- [x] Entweder ist `'unsafe-inline'` aus beiden CSP-Stellen entfernt, und die E2E-Stufe `fake` ist grün (Terminal, Vorschau mit Code und Diagramm; der Agent prüft einzelne Fälle, die ganze Stufe läuft der Koordinator am Ende der Welle); oder es bleibt mit einem Kommentar an beiden Stellen, der die Quelle nennt, die es braucht.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, Umsetzung (Paket 6.9): **`'unsafe-inline'` bleibt, begründet.** Ohne die Erlaubnis gehen Terminal, Code und Diagramme kaputt, und keine Quelle lässt sich ohne Umbau oder neue Abhängigkeit über Hashes oder Nonces erlauben.

  **Messung.** Stand `db10703d` (feature/fundament), Linux x64 (Kernel 7.0.0-44, xvfb), Electron 45.7.0, E2E-Build (`npm run build:e2e`) mit `style-src 'self'` an beiden Stellen (Kopfzeile von `app://` und `<meta>`). Zwei Probefälle in der Stufe `fake` (`MINIMAP_E2E_GREP=CSP-Probe`, danach wieder gelöscht, nicht im Commit). Gezählt über `securitypolicyviolation` im Fenster (Element und Direktive) und über die Konsole (`Applying inline style violates … 'style-src 'self''`).

  | Quelle | Art | Verstöße ohne `'unsafe-inline'` | Folge |
  | --- | --- | --- | --- |
  | Start, Startseite, Umgebung öffnen | – | 0 | – |
  | Vue `:style` | CSSOM (`el.style`) | 0, obwohl im Raster 42 Elemente ein `style`-Attribut tragen | keine |
  | Canvas (Vue Flow) | CSSOM | 0 | keine |
  | Eigenes CSS im Build | Dateien über `<link>` | 0 | keine |
  | xterm.js 6.0.0 mit `addon-webgl` 0.19.0 | `<style>` in `.xterm-screen` (Farben der Bildlaufleiste); mit dem DOM-Renderer, falls WebGL fehlt, zusätzlich Zellmaße und Textfarben | 2 Terminals: 2 `<style>`, beide mit `sheet === null`; 72 Meldungen in der Konsole (jedes Setzen von `textContent` wird neu geprüft, 28 davon der leere Anfangsinhalt) | Bildlaufleiste ohne Farben; ohne WebGL bricht die Darstellung des Texts |
  | Shiki 4.6.1 | `style`-Attribute im HTML aus `v-html` (`pre.shiki`: Hintergrund, `--digits`; `span`: Farbe) | README als Quelltext: 6 Ereignisse (2 `pre`, 4 `span`); Markdown mit `ts`-Block: 2 `pre`, 8 `span` | Code ohne Farben, Zeilennummern ohne Breite |
  | Pele 1.13.0 | `style`-Attribute im SVG (`svg.pele`, `rect`) | ein Flussdiagramm `A --> B`: 2 `svg`, 4 `rect` | Diagramm ohne die Stile aus den Attributen |
  | Vite beim Entwickeln | `<style>` je CSS-Modul, eingefügt von `@vite/client` | nicht gemessen (Dev-Server nicht gestartet); folgt aus dem Aufbau von Vite | ohne die Erlaubnis wäre die Oberfläche beim Entwickeln ohne CSS |

  **Warum keine Hashes oder Nonces:** Die Inhalte der `<style>` von xterm.js hängen von Farben und Zellmaßen ab, die Attribute von Shiki und Pele vom Text; Hashes für Attribute bräuchten zudem `'unsafe-hashes'`. Nonces setzt keine der Bibliotheken auf ihre Elemente. Auch eine Teilung in `style-src-elem 'self'` und `style-src-attr 'unsafe-inline'` hilft nicht, denn xterm.js braucht die Elemente. **Optionen für später:** Shiki und Pele auf Klassen umstellen (für Shiki etwa `transformerStyleToClass` aus `@shikijs/transformers`, eine neue Abhängigkeit, mit den Regeln über `adoptedStyleSheets`, die die CSP nicht prüft); das nähme die Attribute weg, xterm.js bliebe aber der Grund für die Erlaubnis.

  **Änderung:** Kommentar an `APP_CONTENT_SECURITY_POLICY` (`src/main/adapters/electron/app-protocol.ts`) mit den Quellen, Kommentar am `<meta>` in `src/renderer/index.html` mit Verweis dorthin, ein Satz unter „Was wohin gehört“ in `docs/architecture.md` (einen Abschnitt „Sicherheit“ gibt es dort nicht). Dev-Modus und gepackte App nutzen dieselben Direktiven (`app-protocol.test.ts` hält sie gleich), also gilt die Begründung für beide. Die CSP selbst ist unverändert.

  **Kriterien:**
  - Messung je Quelle: erfüllt, Tabelle oben mit Stand und System.
  - `'unsafe-inline'` entfernt oder begründet: zweiter Zweig erfüllt, Kommentar an beiden Stellen nennt xterm.js, Shiki, Pele und Vite. Die E2E-Stufe `fake` bleibt damit unberührt; nach dem Zurücksetzen ist der E2E-Build wieder mit `'unsafe-inline'` gebaut.

  **Geprüft:** `npx vitest run --project node tests/unit/main/adapters/electron/app-protocol.test.ts` (7 bestanden), `npm run check:fast` (4 Testdateien, 53 Tests bestanden), `npm run lint` (`max-lines`: 30 Treffer, unverändert; `app-protocol.ts` hat 69 Zeilen), `npm run quality:change -- --base feature/fundament` (keine Befunde in 4 geänderten Dateien). **Nicht geprüft:** Dev-Modus mit Messung, macOS und Windows, `npm run check`, die ganze E2E-Stufe.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 1 (Messung je Quelle) und der zweite Zweig von Kriterium 2 (begründet an beiden CSP-Stellen) wie oben belegt. Alle Kriterien abgehakt, in die Prüfspalte.
