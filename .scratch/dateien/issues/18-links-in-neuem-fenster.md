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

- [ ] **1. Tests für `opensElsewhere`, scheitern lassen.** Linke Taste ohne Zusatz: `target` `''` und `_self` → `false`; `_blank`, `_top`, `_parent`, `irgendwas` → `true`. `target` leer, `baseTarget` `_blank` → `true`. Mittlere Taste (`button: 1`) → `true`. Linke Taste mit `ctrlKey`, `metaKey` oder `shiftKey` → `true`.
  Run: `npx vitest run src/main/explorer/preview-frame-links.test.ts` → FAIL.
- [ ] **2. `opensElsewhere` und `LINK_GUARD_SCRIPT` schreiben.** Das Skript beginnt mit `const opensElsewhere = ${opensElsewhere.toString()}` (so stimmt der Name auch, wenn der Bau die Funktion umbenennt, und geprüft ist, was im Rahmen läuft), steht als Ganzes in `{ … }` und meldet sich so an:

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
- [ ] **3. In `guardPreviewFrames` einsetzen.** Bei `did-frame-finish-load` den Rahmen mit `webFrameMain.fromId(frameProcessId, frameRoutingId)` holen; ist er kein Hauptrahmen und trägt `ticketOf(frame.url)` ein gültiges Ticket, `frame.executeJavaScript(LINK_GUARD_SCRIPT)` aufrufen; ein Fehler geht an `logError`. Die Datei selbst bleibt unverändert.
- [ ] **4. In der laufenden App prüfen** (`npm run dev`): im Klick-Dummy einen Link mit `target="_blank"` klicken → Leiste mit der Adresse, kein Browser. Mittlere Taste und Strg+Klick ebenso. Ein Link auf `#abschnitt` springt weiter in der Seite.
  **Wenn `executeJavaScript` im abgeschotteten Rahmen nicht läuft:** nicht `allow-popups` setzen und die Datei nicht umschreiben. Stattdessen anhalten, den Befund unter „Comments“ festhalten und den Nutzer fragen (Spec 5: Grenze in 4.4 oder anderer Weg).
- [ ] **5. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 04: Links in neuem Fenster zeigen die Leiste`.

## Acceptance criteria

- [ ] Ein Link mit `target="_blank"` auf eine `http`/`https`-Adresse zeigt die Leiste und öffnet nichts
- [ ] Mittlere Taste und Strg/Cmd/Umschalt+Klick ebenso
- [ ] `window.open` aus einem Skript bleibt ohne Wirkung
- [ ] Die ausgelieferte Datei ist Byte für Byte die Datei der Umgebung
- [ ] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments
