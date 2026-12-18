# Spike 03 (SP-01): WebContentsView, CDP und Überlagerung

Ticket: [03](../../issues/03-spike-native-view-cdp.md) · Entscheidung: [ADR 0020](../../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md) · Code und Rohdaten: `spikes/design-studio-03/` (Branch `spike/design-studio-03`) · 12. Dezember 2026

**Empfehlung: Go mit Bedingungen.** Unter Windows tragen Lage, Überlagerung (eingefrorene Aufnahme), CDP und Abbau. Bedingungen: macOS und das gepackte Paket nachmessen (Ticket 22), die Regeln unten in Ticket 10 aufnehmen.

## Frage

Trägt eine `WebContentsView` je Browser-Tab mit Electron 45.7.0 Lage, Fokus, Dialoge und Abbau, und liefert `webContents.debugger` die CDP-Teile, die Auswahl und Aufnahme brauchen (Spec Q4, Konzept §7, ADR-B01)? Welcher minimale Adaptervertrag folgt daraus für Ticket 10?

## Aufbau

- Electron 45.7.0 (Chromium 156.0.8078.129), Windows 11 Pro 10.0.26300, 22 logische Kerne.
- Bildschirme: Haupt 3840 × 2400 mit Skalierung 2 (1920 × 1200 DIP), zwei Nebenbildschirme 1920 × 1080 mit Skalierung 1.
- Gastgeber-Fenster wie `electronWindowHost` unter Windows: `titleBarStyle: 'hidden'`, `titleBarOverlay` 40 px, Preload, `sandbox`, `contextIsolation`. Gastfläche (`#slot`, magenta) in einem Raster mit Seitenleiste 250 px.
- Gast wie Ticket 10: `WebContentsView` ohne Preload, `sandbox`, eigene Partition ohne `persist:`. Gastseite grün mit cyanfarbenem Rahmen am Rand des Viewports, Knopf mit `data-testid`, `aria-describedby`, Eingabefeld, Media-Query-Paar bei 600 px.
- Lage: Oberfläche meldet `getBoundingClientRect()` der Gastfläche bei `ResizeObserver`, `resize` und Wechsel von `devicePixelRatio`, mit Generation; der Hauptprozess setzt `Rechteck × getZoomFactor()` als Bounds.
- Pixelprüfung: Bildschirmaufnahme über `desktopCapturer`, zwei Passmarken in der Oberfläche legen Ursprung und Maßstab fest. Gezählt werden magentafarbene Pixel (unbedeckte Gastfläche) und die Abweichung des Cyan-Rahmens vom Soll.
- Skripte: `bounds.mjs`, `overlay.mjs`, `cdp.mjs`, `teardown.mjs`, `focus.mjs`; Ergebnisse als JSON und PNG unter `results/`. Aufruf: `electron spikes/design-studio-03/<skript>.mjs --tag=<name> [--force-device-scale-factor=…]`.
- **Hinweis zur Umgebung:** `node_modules/electron/dist/electron.exe` im Haupt-Checkout passt nicht zu seinem `v8_context_snapshot.bin` (V8 15.6.75.63 gegen 15.6.75.95, Absturz beim Start). Gemessen wurde mit einer frischen Entpackung von `electron-v45.7.0-win32-x64.zip` aus dem Electron-Cache in den Scratchpad; `node_modules` blieb unberührt. Sollte vor dem nächsten `npm run test:e2e` geprüft werden.

## Messungen

### 1. Lage bei Zoom, Resize und Skalierung

Abweichung des Seiten-Viewports (Cyan-Rahmen) vom Soll in Bildpixeln, je Kante links/oben/rechts/unten; Magenta = sichtbare Pixel der Gastfläche. Rundung `cover` (Kanten nach außen).

| Lauf | Zoom 0,8 | Zoom 1 | Zoom 1,25 | Zoom 1,5 | Magenta |
|---|---|---|---|---|---|
| Skalierung 2 (nativ) | −0,4/−0,8/2,0/0,4 | 0/0/0/0 | −1/0/2/0 | 0/0/2/2 | 0 |
| `--force-device-scale-factor=1` | −0,2/−0,4/1/0,2 | 0/0/0/0 | −0,5/0/0/0 | 0/0/1/1 | 0 |
| `--force-device-scale-factor=1.25` | −0,2/−0,4/0,4/−0,2 | 0/0/0,4/−0,4 | −0,5/0/0,4/−0,4 | −1/0/−0,6/0,6 | 0 |
| `--force-device-scale-factor=1.5` | −1,2/−0,4/−1/−0,8 | 0/0/−1/−1 | −1,5/0/−1/1,4 | 0/0/0/−1 | 0 |
| Skalierung 2, Rundung `round` | −0,4/1,2/0/0,4 | 0/0/0/0 | 1/0/0/0 | 0/0/0/0 | **2.119** (0,8), **1.420** (1,25) |
| `--force-device-scale-factor=1.5`, Rundung `round` (Gegenprobe) | −1,2/−0,4/−2/−1,8 | 0/0/−1/−1 | −0,5/0/−1/0,4 | 0/0/0/−1 | 0 |

- Größte Abweichung: 2 Bildpixel (1 DIP bei Skalierung 2). Mit `round` bleibt bei Skalierung 2 und Zoom 0,8 und 1,25 ein Streifen der Gastfläche sichtbar; `cover` beseitigt ihn bei höchstens 1 DIP Überstand.
- **Grenze der erzwungenen Läufe:** Auch die Gegenprobe mit `round` bei 1,5 zeigt 0 Magenta. Die Aufnahme löst dort Streifen unter 1 DIP nicht auf; die Läufe mit 1,25 und 1,5 belegen die Lage auf etwa 1 DIP genau, nicht die Lückenfreiheit. Lückenfrei ist nur bei Skalierung 2 (nativ) belegt.
- Zoom der App: Die Seite meldet selbst (Ereignis `resize`), 5–30 ms nach `setZoomFactor` (meist unter 20 ms). Der Gast behält Zoom 1, seine Breite (`innerWidth`) ist genau die Breite der View in DIP; `devicePixelRatio` des Gastes ist die Skalierung des Bildschirms.
- Resize: 30 Schritte `setSize` im Abstand von 16 ms, alle angewandt. Zeit bis zur neuen Lage, Median / p95: 20,5 / 31,7 ms (Skalierung 2), 25,5 / 37,2 ms (1), 15,9 / 24,8 ms (1,25), 18,4 / 27,0 ms (1,5). Danach 0 Magenta. Während des Ziehens hinkt die View also ein bis zwei Bilder hinterher; mit Einzelbildern nicht belegt.
- Echter Wechsel der Skalierung: Fenster vom Bildschirm mit 2 auf einen mit 1 und zurück. Meldungen `resize` und `pixel-ratio` nach 34–35 ms, neue Lage nach 46 ms; danach 0/0/0/0 und 0 Magenta in beide Richtungen. Windows skaliert dabei die Fenstergröße selbst um (1280 × 800 → 630 × 395 bzw. 2580 × 1610 bei `setBounds` über die Grenze); die View folgt dem richtig, das Verhalten betrifft nur das Fenster.
- Viewport-Preset: View auf 390 DIP → `innerWidth` 390, `matchMedia('(max-width: 600px)')` wahr, `::after` zeigt „mobile“; zurück auf 1245 → „desktop“. Gilt in allen Läufen.
- Mit `--force-device-scale-factor` stimmt die Bildschirmaufnahme nicht mit Electrons Umrechnung überein (Fenster kleiner als erwartet). Die Passmarken gleichen das aus, die Genauigkeit liegt dann bei etwa 1 DIP statt 1 Bildpixel.

Belege: `results/bounds-*.json`, Ausschnitte `results/bounds-<lauf>-zoom-<faktor>.png`, `bounds-native-moved-*.png`.

### 2. Dialoge, Menüs und Schubladen über der View

- Ohne Vorkehrung: Der `<dialog>` der App ist unter der View unsichtbar (`overlay-native-1-dialog-ohne-einfrieren.png`).
- **Eingefrorene Aufnahme** (`capturePage` → Bild als `<img>` in die Gastfläche → zwei Frames → `setVisible(false)` → Dialog; zurück: Dialog zu → `setVisible(true)` → zwei Frames → Bild weg). 20 Läufe je Format und Seite, Median / p95 in ms. „Prüfseite“ ist die flache grüne Seite, „Clickdummy“ ist `docs/clickdummy.html` (Maßstab aus ADR 0018) als realistische Seite:

| | Aufnahme | Kodieren | Senden, Dekodieren, Malen | Bis verborgen (gesamt) | Zurück |
|---|---|---|---|---|---|
| Skalierung 2, Prüfseite, PNG (2010 × 1456, 29 kB) | 29,2 | 56,1 | 11,8 | 105,4 / 167,9 | 50,2 / 51,9 |
| Skalierung 2, Prüfseite, JPEG 85 (65 kB) | 31,5 | 40,2 | 12,4 | 90,0 / 120,7 | 50,2 / 67,1 |
| Skalierung 2, Clickdummy, PNG (278 kB) | 29,7 | 84,7 | 35,3 | 156,4 / 225,2 | 50,8 / 60,3 |
| Skalierung 2, Clickdummy, JPEG 85 (259 kB) | 32,5 | 32,2 | 27,7 | **105,2 / 134,5** | 50,2 / 70,6 |
| Skalierung 1, Prüfseite, JPEG 85 (1006 × 728, drei Läufe) | 15,8–19,3 | 6,2–6,7 | 7,8–9,7 | 37,4–38,0 / 53,1–72,7 | 50,2–50,5 / 52,3–75,6 |
| Skalierung 1, Clickdummy, PNG (118 kB) | 25,6 | 34,1 | 27,7 | 94,0 / 110,4 | 50,2 / 52,6 |
| Skalierung 1, Clickdummy, JPEG 85 (107 kB) | 25,5 | 12,6 | 31,7 | **72,4 / 103,3** | 50,2 / 54,4 |

  `setVisible(false)` selbst dauert 5–6 ms. Dialog und Schublade erscheinen sichtbar über der Aufnahme (`overlay-native-2-…png`, `-3-…png`, mit Clickdummy `overlay-native-clickdummy-2-…png`). Ein erster Lauf mit Skalierung 1 endete nicht innerhalb der 110 s des Aufrufs; drei Wiederholungen mit Zeitgrenze an jedem Schritt liefen durch (je unter einer Minute). Ein Hänger ließ sich nicht nachstellen, eine Ursache im Spike ist nicht ausgeschlossen (parallel lief ein anderer Spike mit Electron). Das Bild deckt sich mit der View, ein Sprung war im Ausschnitt nicht zu sehen. Ob es beim Umschalten flackert, ist mit Einzelbildern nicht belegt.
- **Natives Menü:** `Menu.popup` über der View liegt darüber (`-4-natives-menue-ueber-view.png`). Das App-Menü (☰, `showAppMenu`) und Kontextmenüs von Electron brauchen kein Einfrieren; Menüs aus HTML schon.
- **Durchsichtige zweite View der App** über dem Gast (`setBackgroundColor('#00000000')`, zuletzt angefügt): sichtbar darüber, Gast scheint durch (`-5-…png`), Umschalten 6,6 ms (p95 11,0). Kostet einen eigenen Renderer (eigene PID) mit eigenem Zustand.
- **Verborgene View** (entscheidet über Tickets 13 und 14):

| | `setVisible(false)` | `removeChildView` |
|---|---|---|
| `capturePage` | liefert ein Bild in voller Größe | hängt (Zeitgrenze 3 s) |
| `Page.captureScreenshot` | hängt | hängt |
| `DOM.getNodeForLocation` | geht | geht |
| `document.visibilityState` | `hidden` | `visible` |
| `requestAnimationFrame` | läuft | läuft nicht |

  Ob das Bild von `capturePage` bei verborgener View der letzte Stand oder neu gezeichnet ist, ist nicht geprüft.

### 3. CDP über `webContents.debugger`

Alles gegen 45.7.0, Protokoll `1.3`:

- `attach` 0,6 ms; zweites `attach`: „Debugger is already attached to the target“.
- `DOM.getNodeForLocation` (150, 90) → `backendNodeId` 3, `nodeId` 16, `frameId`; `DOM.describeNode` → `button` mit `id`, `data-testid="kunde-anlegen"`, `aria-describedby`.
- `DOM.getBoxModel` → Rahmen (45, 65)–(245, 113), 200 × 48, Margin, Padding, Content wie im CSS.
- `Accessibility.getPartialAXTree` mit `fetchRelatives` → `button` „Kunde anlegen“, Beschreibung „Legt einen neuen Kunden an“, Vorfahre `navigation` „Hauptnavigation“, `RootWebArea`. **Für das Eingabefeld liefert der Baum den Wert („geheim“)**: Der Adapter muss `value` verwerfen.
- `CSS.getComputedStyleForNode` (nach `DOM.pushNodesByBackendIdsToFrontend`) → `display`, `margin-top`, `padding-top`, `font-size` 13.3333px, Größe, Farben.
- `Page.captureScreenshot` mit `clip` (200 × 48, `scale: 1`) → PNG 400 × 96, also in Gerätepixeln (`results/cdp-native-knopf.png`).
- Zeiten über 20 Läufe, Median / p95 in ms: Hit-Test 1,2 / 5,4; Box-Modell 1,1 / 2,6; AX-Ausschnitt 1,8 / 2,7; Screenshot mit Zuschnitt 73,7 / 91,1.
- Neu laden: bleibt angehängt; alte `backendNodeId` → „Could not compute box model.“
- **Navigation auf andere Herkunft** (Prozesswechsel): bleibt angehängt, Befehle gehen; **die alte `backendNodeId` 3 (vorher `button#probe`) ist „gültig“ und beschreibt nach `DOM.describeNode` jetzt das `<html>` des neuen Dokuments.** Referenzen ohne Dokumentgeneration wären falsch.
- DevTools am Gast öffnen und schließen: Debugger bleibt angehängt, Befehle gehen.
- `detach()`: Ereignis `detach` mit Grund „target closed“; Befehle danach: „No target available“.
- **Absturz** (`forcefullyCrashRenderer`, `render-process-gone` mit `crashed`): kein `detach`-Ereignis, `isAttached()` bleibt wahr, Befehle **hängen** (Zeitgrenze 3 s). Nach `reload` wieder angehängt, Befehle gehen.
- Schließen mit angehängtem Debugger: `detach` mit „target closed“.

### 4. Abbau, 20 Zyklen

Ablauf je Zyklus: Gast mit eigener Partition erzeugen → anfügen → laden → Debugger anhängen → Absturz (8 ×) bzw. Schließen (8 ×) bzw. Seite mit `beforeunload` nach Klick schließen (4 ×) → Debugger lösen → `removeChildView` → `webContents.close()`.

- `destroyed` nach 1–2 ms in allen 20 Zyklen, auch bei `beforeunload` (`will-prevent-unload` kam nicht, `close()` wartet ohne Option nicht).
- Danach: `webContents.getAllWebContents()` genau wie vorher (nur das Fenster, gleiche ID), keine zusätzlichen Renderer-Prozesse in `app.getAppMetrics()`.
- Gegenproben:
  - View nur abnehmen, nicht schließen: 1 Gast-WebContents und 1 Renderer bleiben.
  - `close({ waitForBeforeUnload: true })` mit `beforeunload`: `will-prevent-unload` kommt, der Gast bleibt.
  - **Fenster schließen, während die View angehängt ist: Der Gast bleibt übrig.** Electron schließt Gäste einer `WebContentsView` nicht mit dem Fenster.
- Speicher im Hauptprozess (Working Set, je eine Messung): 20 Zyklen mit je eigener Partition 102,8 → 122,9 MB, mit einer gemeinsamen Partition 103,0 → 109,0 MB. Das spricht dafür, dass flüchtige Sessions bis zum Ende der App bleiben (etwa 0,7 MB je Partition); mit einer Messung je Variante ist das ein Hinweis, kein Beleg.

Belege: `results/teardown-native.json`, `results/teardown-shared-partition.json`.

### Fokus (Ticket, Q4, ADR-B01)

Mit `sendInputEvent`, nicht mit echter Tastatur:
- Klick in den Gast: Gast hat den Fokus, die App nicht.
- Esc ohne Weiche: landet im Gast, die App sieht nichts (wie beim `iframe` in ADR 0018).
- Esc mit `before-input-event` am Gast (`preventDefault`, `window.webContents.focus()`): nach 0,9 ms, Gast sieht nichts, App hat den Fokus.
- View verbergen, während sie den Fokus hat: danach hat ihn weder Gast noch App.

Nicht geprüft: Kürzel aus dem Menü mit echter Tastatur, Tab-Reihenfolge zwischen App und Gast, Bildschirmleser.

## Ergebnis je Abnahmekriterium

| Kriterium | Ergebnis |
|---|---|
| Bounds bei DPI-Wechsel, App-Zoom und Resize auf Windows und macOS gemessen | **Teilweise erfüllt.** Windows: erfüllt (Zoom 0,8–1,5, Skalierung 1/1,25/1,5 erzwungen, echter Wechsel 2 ↔ 1, Resize, Viewport 390). macOS: hier nicht messbar (kein Mac); Linux: nicht gemessen. |
| Dialoge, Menüs und Schubladen über der View: native Lösung oder eingefrorene Aufnahme | **Erfüllt.** Eingefrorene Aufnahme für Dialog und Schublade, mit dem Clickdummy im Median 105 ms (Skalierung 2) bzw. 72 ms (Skalierung 1), JPEG; native Menüs liegen von selbst darüber; durchsichtige App-View als native Alternative gezeigt. |
| CDP-Attach/Detach, DOM-Hit-Test, Box-Modell, Accessibility-Ausschnitt und Screenshot gegen 45.7.0 | **Erfüllt.** Alles geht; Befunde: Hängen nach Absturz, `backendNodeId` über Dokumente hinweg, AX liefert Eingabewerte, Screenshot hängt bei verborgener View. |
| Crash und Schließen hinterlassen keine Gast-WebContents (20 Zyklen) | **Erfüllt** mit dem Abbau oben; die Gegenproben zeigen, wo es ohne ihn Reste gibt (nur abnehmen, Fenster schließen, `waitForBeforeUnload`). |
| ADR unter `docs/adr/` begründet die Abweichung | **Erfüllt:** ADR 0020. |
| Minimaler Adaptervertrag für Ticket 10 | **Erfüllt:** Abschnitt unten. |

## Minimaler Adaptervertrag für Ticket 10

### Port `BrowserHost` (`src/main/ports/browser-host.ts`)

Electron-Objekte bleiben im Adapter (`src/main/adapters/electron/browser-host.ts`). Gründe als geschlossene Menge, nie Ausnahme oder Text (`docs/architecture.md`, „Fehler und Ergebnisse“):

```ts
/**
 * Warum ein Aufruf am Browser-Tab nicht ging:
 * - `gone`: Den Tab gibt es nicht mehr (geschlossen, Fenster zu).
 * - `crashed`: Der Renderer ist abgestürzt; erst nach Neuladen wieder.
 * - `stale-document`: Die Referenz gehört zu einer älteren Dokumentgeneration.
 * - `busy`: Der Tab ist gerade eingefroren oder lädt die Aufnahme.
 * - `timeout`: CDP oder Aufnahme hat die Zeitgrenze überschritten.
 * - `hidden`: Aufnahme bei verborgener View nicht möglich.
 * - `capability-unavailable`: Debugger nicht anhängbar oder gelöst.
 * - `limit`: schon fünf Tabs in diesem Fenster.
 * - `invalid-address`, `blocked-origin`: Navigation abgewiesen (Regeln aus SP-02).
 * - `failed`: sonst.
 */
export type BrowserReason = 'gone' | 'crashed' | 'stale-document' | 'busy' | 'timeout' | 'hidden'
  | 'capability-unavailable' | 'limit' | 'invalid-address' | 'blocked-origin' | 'failed'

/** Dokumentgeneration: steigt bei jedem Dokumentwechsel (Laden, Reload, Prozesswechsel, Absturz). */
export interface DocumentRef { tabId: TabId; documentEpoch: number }
export interface NodeRef extends DocumentRef { backendNodeId: number }

export interface BrowserHost {
  open(owner: WindowScope, tab: { tabId: TabId; slot: number; address: GuestAddress }): Promise<DocumentRef | Refused<BrowserReason>>
  navigate(tabId: TabId, action: { kind: 'load'; address: GuestAddress } | { kind: 'back' | 'forward' | 'reload' | 'stop' }): Promise<DocumentRef | Refused<BrowserReason>>
  /** Letzte Meldung gewinnt; ältere Geometrie-Generationen werden verworfen. */
  place(tabId: TabId, geometry: { generation: number; rect: CssRect } | { generation: number; shown: false }): void
  /** Aufnahme vor dem Verbergen; das Bild trägt die Dokumentgeneration. */
  freeze(tabId: TabId): Promise<{ frozenId: FrozenId; document: DocumentRef; size: Size } | Refused<BrowserReason>>
  hide(tabId: TabId, frozenId: FrozenId): void
  thaw(tabId: TabId): void
  hitTest(document: DocumentRef, point: CssPoint): Promise<NodeRef | Refused<BrowserReason>>
  /** Rolle, Name (gekürzt), Test-ID, bis zu drei Vorfahren, Box-Modell, Layout-Stilsatz; nie `value`. */
  describe(node: NodeRef): Promise<ElementFacts | Refused<BrowserReason>>
  capture(document: DocumentRef, clip: CssRect): Promise<CaptureBytes | Refused<BrowserReason>>
  focusHost(tabId: TabId): void
  close(tabId: TabId): Promise<void>
  /** Alle Tabs eines Fensters schließen (Ende des Fensterbereichs). */
  closeScope(owner: WindowScope): Promise<void>
  on(listener: (event: BrowserHostEvent) => void): Disposable
}

export type BrowserHostEvent =
  | { kind: 'document'; document: DocumentRef; url: string; title: string } // neue Generation
  | { kind: 'loading'; tabId: TabId; loading: boolean }
  | { kind: 'crashed'; tabId: TabId }
  | { kind: 'debugger-detached'; tabId: TabId }
  | { kind: 'escape'; tabId: TabId } // Esc im Gast, über before-input-event
  | { kind: 'closed'; tabId: TabId }
```

Der Fake unter `tests/fakes/` hält dieselben Gründe und Generationen; Ticket 09 baut gegen ihn.

### IPC-Vertrag `browser.*` (Ausschnitt für Ticket 10)

| Nachricht | Art | Inhalt | Antwort |
|---|---|---|---|
| `browser.report-bounds` | send | `tabId`, `generation`, Rechteck in CSS-Pixeln | – (Hauptprozess rechnet mit `getZoomFactor()` des Senders; die Oberfläche schickt keinen Zoom) |
| `browser.freeze` | request | `tabId` | `FrozenView \| Refused<BrowserReason>` (`frozenId`, `imageUrl`, `documentEpoch`) |
| `browser.hide` | send | `tabId`, `frozenId` (nach dem Malen) | – |
| `browser.thaw` | send | `tabId` | – (Oberfläche nimmt das Bild zwei Frames später weg) |
| `browser.open-tab`, `browser.navigate`, `browser.history`, `browser.close-tab` | request | wie Konzept §6 | Wert oder `Refused<BrowserReason>`, dieselbe Form wie am Port (kein `{ ok: false, … }`, das ist den Aktionen an Sessions vorbehalten) |
| `browser.snapshot-changed` | Ereignis | Tabs, Generationen, Ladezustand, `crashed`, Sequenznummer | – |

Das Bild der Aufnahme geht als JPEG (Qualität um 85), nicht als PNG: Mit dem Clickdummy kostet PNG bei Skalierung 2 rund 50 ms mehr. Gemessen ist eine Data-URL; ein eigenes Schema oder `blob:` spart das Base64 und ist nicht gemessen. Jeder Request prüft den Sender gegen den Besitzer des Tabs (`WindowScope`).

### Lebenszyklus (gemessen begründet)

1. **Öffnen:** Vorschlag, mit SP-02 abzustimmen: Partition je Fenster und Platz (`browser-<fenster>-<platz>`, ohne `persist:`) wiederverwenden und beim Schließen leeren (ob `clearStorageData()` reicht, ist nicht geprüft), statt je Öffnen eine neue (Speicher, siehe Messung 4). Policy vor dem ersten Laden. Debugger erst anhängen, wenn Auswahl gebraucht wird.
2. **Platzieren:** Kanten nach außen runden; Meldungen der Oberfläche bei `ResizeObserver`, `resize` und Wechsel von `devicePixelRatio`; Hauptprozess verwirft ältere Generationen.
3. **Tabwechsel:** inaktive View mit `removeChildView` abnehmen (keine Abfragen an inaktive Tabs, Konzept §7).
4. **Dialog der App:** `freeze` → Oberfläche malt → `hide` (`setVisible(false)`, nicht abnehmen) → danach `focusHost`. Auswahl im eingefrorenen Zustand: Hit-Test geht, Aufnahme kommt aus dem Bild von `freeze`.
5. **Navigation:** jedes Dokument (`did-navigate`, Reload, Prozesswechsel, Absturz) erhöht `documentEpoch`; Knoten-Referenzen älterer Generationen → `stale-document`.
6. **Absturz:** `render-process-gone` → `crashed`, CDP-Aufrufe sofort mit `crashed` beantworten (sie hingen sonst), Freigaben beenden; Reload hängt den Debugger wieder an.
7. **Schließen:** Debugger lösen, `removeChildView`, `webContents.close()` ohne `waitForBeforeUnload`, auf `destroyed` mit Zeitgrenze warten. `closeScope` beim Ende des Fensterbereichs (`closed`), weil das Fenster seine Gäste nicht mitnimmt.
8. Jeder CDP-Aufruf mit Zeitgrenze (Vorschlag 2 s, Screenshot 3 s) → `timeout`.

## Folgen für die Tickets 09–14

- **09 Browser-Ansicht:** Gastfläche meldet ihr Rechteck mit Generation (auch bei `resize` und `devicePixelRatio`). Jeder eigene Dialog, jedes HTML-Menü und die Schublade unter etwa 1100 px (Q11) gehen über Einfrieren; Kriterium ergänzen: „Dialoge und Schubladen über der Seite zeigen die eingefrorene Aufnahme“. Native Menüs (Kontextmenü, ☰) brauchen es nicht. Zustand „Tab beendet“ auch für das Hängen nach Absturz.
- **10 View-Adapter:** Vertrag oben. Kriterien ergänzen: „Fenster schließen schließt seine Gäste“ (heute nicht von selbst), „CDP-Aufrufe nach Absturz enden mit `crashed`, nicht hängend“. Zum Kriterium „eigene flüchtige Partition“ mit SP-02 klären, ob je Öffnen oder je Fenster und Platz (Speicher, Messung 4).
- **11 Quellen:** keine Änderung aus diesem Spike; Neuladen bei Dateiänderung erhöht die Dokumentgeneration.
- **12 Viewports:** Breite der View = Layoutbreite, Media Queries schalten (gemessen). „Zwei DPI-Einstellungen geprüft“ ist unter Windows mit 2 und 1 belegt; macOS fehlt. Für eine skalierte Vorschau (Preset breiter als die Fläche) braucht es `setZoomFactor` am Gast oder CDP `Emulation.setDeviceMetricsOverride`; nicht geprüft.
- **13 Elemente markieren:** Hit-Test über CDP geht auch auf eingefrorener Aufnahme, Picker ohne Klicks der Seite also möglich. Kriterium ergänzen: „`value` aus dem Accessibility-Baum wird verworfen“. „Referenzen älterer Dokumentgeneration abgewiesen“ ist nötig, nicht nur Vorsicht: Nach Prozesswechsel bezeichnet dieselbe `backendNodeId` einen anderen Knoten. Esc im Gast kommt nur über `before-input-event`.
- **14 Bereich markieren:** Aufnahme vor dem Verbergen nehmen (`capturePage` oder `Page.captureScreenshot` bei sichtbarer View); bei verborgener View hängt `Page.captureScreenshot`. Bild in Gerätepixeln (Skalierung 2 → doppelte Größe); „Ausschnitt stimmt bei 100 % und 150 %“ an der Skalierung des Bildschirms und am Zoom der App getrennt prüfen.
- **22 Gate:** macOS (Retina und Wechsel zu Faktor 1), Linux und das gepackte Paket nachmessen; ADR-B01 verlangt es.

## Gemessen und gelesen

**Selbst gemessen** (Windows 11, Electron 45.7.0, nicht gepackt): alle Zahlen und Befunde in „Messungen“ und die Bildbelege unter `spikes/design-studio-03/results/`.

**Nur gelesen, nicht gemessen:**
- Electron-Typen 45.7.0 (`electron.d.ts`): `View.setVisible`/`getVisible` („whether the view should be drawn“), `addChildView` legt eine vorhandene View nach oben, `View.setBorderRadius`, `webContents.close({ waitForBeforeUnload })` (ohne Option kein `beforeunload`), `debugger`-Ereignis `detach`.
- macOS: Bounds sind in DIP relativ zum Elternteil, wie unter Windows; die Skalierung (Retina 2) übernimmt das System. Die Menüs der App liegen dort in der Menüleiste des Systems (`title-bar.ts`), also nicht unter der View. Unklar und zu messen: Wechsel zwischen Retina und externem Bildschirm, Vollbild, abgerundete Fensterecken (`setBorderRadius`), Ampel-Bereich über der View.
- Linux: nicht gemessen; gebrochene Skalierung unter Wayland gilt als heikel.
- Konzept §7 (Electron-Doku zu `<webview>`, `WebContentsView`, `debugger`, Session).

## Offene Risiken

- macOS und gepacktes Paket ungeprüft (Gate Ticket 22).
- Etwa 0,1 s (p95 0,13 s) bis ein Dialog über einer echten Seite erscheint (Skalierung 2); bei größeren Flächen mehr. Ausweg: Aufnahme beim Hover oder vorab, kleiner kodieren.
- Echte Tastatur, Menükürzel und Bildschirmleser zwischen App und Gast nicht geprüft.
- Flackern beim Umschalten nicht mit Einzelbildern belegt.
- Herkunft des kaputten `electron.exe` im Haupt-Checkout unklar.
- `spikes/` steht nicht in den Ausnahmen von fallow: `fallow audit` gegen den Stand vor dem Spike meldet die Spike-Dateien (ungenutzte Dateien, Duplikate, Komplexität). Vor einem Merge nach `main` den Ordner ausnehmen oder nicht mitnehmen.
- Commit `2a1e8c37` enthält ältere Bildausschnitte, die neben dem Fenster Teile des Bildschirms zeigen (Hintergrund, Text eines anderen Fensters); die heutigen Ausschnitte bleiben im Fenster. Vor einem Merge den Branch zusammenfassen.
