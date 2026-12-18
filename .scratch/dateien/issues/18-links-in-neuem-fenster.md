---
stage: verify
---

# 18: Links mit `target="_blank"`

**Früher:** `html-vorschau/04`

**What to build:** Ein Link, der ein neues Fenster öffnen würde (so baut sie `docs/clickdummy.html`), zeigt dieselbe Leiste wie ein gewöhnlicher Link nach außen. Ohne `allow-popups` verwirft Chromium ihn sonst, bevor der Hauptprozess etwas erfährt. [spec.md](../specs/html-vorschau.md) 4.3 und 5, Plan: [plan.md](../specs/html-vorschau-plan.md).

**Status:** ready-for-agent

**Blocked by:** 17

**Files:**
- Create: `src/main/explorer/preview-frame-links.ts`, `src/main/explorer/preview-frame-links.test.ts`
- Modify: `src/main/explorer/preview-frame-guard.ts`

**Interfaces:**
- Consumes: `ticketOf`, `targetOf` (01); `guardPreviewFrames` (02).
- Produces:

```ts
// src/main/explorer/preview-frame-links.ts
/** Öffnete dieser Klick ein neues Fenster? Läuft auch im Rahmen, darum ohne Abhängigkeiten. */
export function opensElsewhere(link: { target: string }, baseTarget: string, click: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): boolean
/** Das Skript für den Rahmen, als Text. */
export const LINK_GUARD_SCRIPT: string
```

## Schritte

- [x] **1. Tests für `opensElsewhere`, scheitern lassen.** Linke Taste ohne Zusatz: `target` `''` und `_self` → `false`; `_blank`, `_top`, `_parent`, `irgendwas` → `true`. `target` leer, `baseTarget` `_blank` → `true`. Mittlere Taste (`button: 1`) → `true`. Linke Taste mit `ctrlKey`, `metaKey` oder `shiftKey` → `true`.
  Run: `npx vitest run src/main/explorer/preview-frame-links.test.ts` → FAIL.
- [x] **2. `opensElsewhere` und `LINK_GUARD_SCRIPT` schreiben.** Das Skript beginnt mit `const opensElsewhere = ${opensElsewhere.toString()}` (so stimmt der Name auch, wenn der Bau die Funktion umbenennt, und geprüft ist, was im Rahmen läuft), steht als Ganzes in `{ … }` und meldet sich so an:

  ```js
  for (const type of ['click', 'auxclick']) {
    addEventListener(type, (event) => {
      if (event.defaultPrevented) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!link) return
      const base = document.querySelector('base[target]')?.getAttribute('target') ?? ''
      if (!opensElsewhere(link, base, event)) return
      event.preventDefault()
      location.assign(link.href)
    })
  }
  ```

  Bewusst in der Blasen-Phase am Fenster: Hat die Seite den Klick selbst behandelt (`preventDefault`), bleibt er ihr. `location.assign` löst `will-frame-navigate` aus; den Rest tut der Wächter aus Ticket 02. Test: `new Function(LINK_GUARD_SCRIPT)` wirft keinen Syntaxfehler. Run → PASS.
- [x] **3. In `guardPreviewFrames` einsetzen.** Bei `did-frame-finish-load` den Rahmen mit `webFrameMain.fromId(frameProcessId, frameRoutingId)` holen; ist er kein Hauptrahmen und trägt `ticketOf(frame.url)` ein gültiges Ticket, `frame.executeJavaScript(LINK_GUARD_SCRIPT)` aufrufen; ein Fehler geht an `logError`. Die Datei selbst bleibt unverändert.
- [x] **4. In der laufenden App prüfen** (`npm run dev`): im Klick-Dummy einen Link mit `target="_blank"` klicken → Leiste mit der Adresse, kein Browser. Mittlere Taste und Strg+Klick ebenso. Ein Link auf `#abschnitt` springt weiter in der Seite.
  **Wenn `executeJavaScript` im abgeschotteten Rahmen nicht läuft:** nicht `allow-popups` setzen und die Datei nicht umschreiben. Stattdessen anhalten, den Befund unter „Comments“ festhalten und den Nutzer fragen (Spec 5: Grenze in 4.4 oder anderer Weg).
- [x] **5. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 04: Links in neuem Fenster zeigen die Leiste`.

## Acceptance criteria

- [x] Ein Link mit `target="_blank"` auf eine `http`/`https`-Adresse zeigt die Leiste und öffnet nichts
- [x] Mittlere Taste und Strg/Cmd/Umschalt+Klick ebenso
- [x] `window.open` aus einem Skript bleibt ohne Wirkung
- [x] Die ausgelieferte Datei ist Byte für Byte die Datei der Umgebung
- [x] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments

Umgesetzt auf `html-vorschau-18`. `npm run check` und `npm run quality:change -- --base 68f84120` grün (keine neue Meldung).

Im echten Electron 45 geprüft (Wegwerf-Probe in `tests/e2e/fake/`, nicht eingecheckt; `MINIMAP_E2E_GREP=… npm run test:e2e -- --stage=fake`, macOS, `shell.openUrl` ersetzt):

- `WebFrameMain.executeJavaScript` läuft im abgeschotteten Rahmen (`sandbox allow-scripts allow-forms`, eigene CSP der Antwort); weder `allow-popups` noch sonst ein Recht nötig, die Datei bleibt unverändert.
- Link mit `target="_blank"` auf `https`: Leiste mit der Adresse, `shell.openUrl` ungerufen, kein neues Fenster; erst „Im Browser öffnen“ ruft es genau einmal mit der Adresse.
- Mittlere Taste, Cmd+Klick und Umschalt+Klick auf einen Link ohne Ziel bzw. mit `_self`: Leiste.
- Klick-Dummy (Kopie von `docs/clickdummy.html` im Beispielprojekt): ein Link wie aus `inlineMarkdown` (`target="_blank" rel="noopener noreferrer"`) zeigt die Leiste; die Klick-Behandlung des Dummys stört nicht.
- `window.open('https://…')` aus einem Skript gibt `null` zurück, keine Leiste, kein Fenster.
- Ein Link, dessen Klick die Seite selbst behandelt (`preventDefault`), bleibt ihr: keine Leiste.
- `href="#unten" target="_blank"` springt in der Seite (`scrollY` 2275, `location.hash` `#unten`), keine Leiste. Rechte Taste: keine Leiste.
- Relativer Link `weiter.html` mit `_blank`: Adresse im eigenen Schema ohne gültiges Ticket, still verhindert, der Rahmen bleibt auf seiner Seite.

Abweichungen und Grenzen:

- **Strg+Klick unter macOS** ist dort die Geste fürs Kontextmenü: Chromium meldet nur `contextmenu` (`ctrlKey: true`, `button: 0`), kein `click`. Es erscheint keine Leiste und es öffnet sich nichts, wie bei einem Rechtsklick. Unter Windows/Linux kommt `click` mit `ctrlKey`; das deckt nur der Komponententest ab, im echten Electron nicht geprüft.
- **Rechte Taste:** `auxclick` meldet auch sie (`button: 2`); `opensElsewhere` gibt dafür `false` zurück (zusätzlicher Testfall, im Ticket nicht genannt).
- **Drosselung:** Mehr als fünf Link-Anfragen je Fenster in zehn Sekunden verfallen auch hier (Review 5); in der Probe fiel das auf, als zwei Fälle hintereinander liefen.
- Das Skript greift erst nach `did-frame-finish-load`; ein Klick, bevor der Rahmen fertig geladen hat, geht den alten Weg (Chromium verwirft ihn).
- Der Wächter sucht `a[href]` und `area[href]` und nimmt nur ein `href` als Text (ein SVG-`<a>` übergeht er).
- **Ohne Electron-Typ:** `src/main/explorer` importiert `electron` nicht (architecture/31). `guardPreviewFrames(page, tickets, { frameOf, log, now? })` bekommt `frameOf` (in `windows.ts`: `webFrameMain.fromId`) und `log` mit; `now` steht jetzt im selben Objekt statt als drittes Argument. Ein Fehler von `executeJavaScript` geht an `log.error` (es gibt kein `logError`).
- Tests liegen wie im Repo üblich unter `tests/unit/...`; Commit-Text nach Vorgabe `dateien/18: …`.

Für 19: ADR-Befund „`executeJavaScript` im abgeschotteten Rahmen geht“; Strg+Klick unter macOS (siehe oben); Strg+Klick unter Windows im echten Electron noch offen.
