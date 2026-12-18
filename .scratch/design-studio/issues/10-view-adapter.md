---
stage: verify
---

# 10: View-Adapter: WebContentsView, IPC und Lebenszyklus

**What to build:** Electron-Adapter für den Port `BrowserHost` aus 09 (`src/main/adapters/electron/browser-host.ts`) mit `WebContentsView` je Tab und `webContents.debugger`, typisierter Vertrag `browser.*` und Abbau an den Fensterbereich gebunden (S6, ADR 0020).

**Type:** task

**Blocked by:** 03, 09

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S6, S9), [Konzept](../specs/design-studio.md), [Spike 03](../research/spikes/03-webcontentsview-cdp.md) „Minimaler Adaptervertrag“ und „Lebenszyklus“, [ADR 0020](../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md).

## Abnahmekriterien

- [x] Laden, Zurück, Vorwärts, Reload, Abbruch, Schließen und Crash im nativen E2E geprüft.
- [x] Gast ohne App-Preload, `sandbox`, `contextIsolation`, ohne `nodeIntegration`, in der flüchtigen Partition seiner registrierten Quelle (ohne `persist:`, je Quelle wiederverwendet, beim Schließen ihres letzten Tabs geleert); ein Cookie ist nach Schließen und Neuöffnen weg (E2E).
- [x] IPC `browser.report-bounds`, `browser.freeze`, `browser.hide`, `browser.thaw`, `browser.open-tab`, `browser.navigate`, `browser.history`, `browser.close-tab`, Ereignis `browser.snapshot-changed` wie im Vertrag aus Spike 03; Antworten als Wert oder `Refused<BrowserReason>`; ein fremder Sender (nicht der `WindowScope` des Tabs) wird abgewiesen (Test).
- [ ] Bounds: Rechteck × `getZoomFactor()` des Senders, Kanten nach außen gerundet, ältere Geometrie-Generationen verworfen (Unit-Test); unter Windows bei Skalierung 2 und App-Zoom 0,8, 1, 1,25 und 1,5 keine unbedeckten Pixel der Gastfläche (E2E-Pixelprüfung).
- [x] Tabwechsel nimmt die inaktive View mit `removeChildView` ab; an inaktive Tabs gehen keine CDP-Abfragen.
- [ ] Einfrieren: `capturePage` als JPEG (Qualität um 85), dann `setVisible(false)` (nicht abnehmen), dann Fokus an die App; `thaw` zeigt die View wieder. Mit `docs/clickdummy.html` unter Windows bei Skalierung 2 bis verborgen p95 ≤ 150 ms (Spike 03: 134 ms).
- [ ] Jedes Dokument (Laden, Reload, Wechsel der Herkunft, Absturz) erhöht `documentEpoch`; eine `NodeRef` einer älteren Generation ergibt `stale-document`, auch nach Navigation auf eine andere Herkunft, wo dieselbe `backendNodeId` einen anderen Knoten bezeichnet (E2E).
- [ ] Absturz (`render-process-gone`): Ereignis `crashed`, laufende und neue CDP-Aufrufe enden sofort mit `crashed` statt zu hängen, Freigaben enden; Reload hängt den Debugger wieder an (E2E mit `forcefullyCrashRenderer`).
- [x] Jeder CDP-Aufruf hat eine Zeitgrenze (2 s, Aufnahme 3 s) und endet sonst mit `timeout`; `Page.captureScreenshot` wird bei verborgener View nie gerufen (`hidden`).
- [x] Debugger beim ersten Laden angehängt (S16); ein zweites Anhängen oder ein gelöster Debugger ergibt `capability-unavailable`, Ereignis `debugger-detached`.
- [x] `describe` liefert Rolle, Name, Test-ID, bis zu drei Vorfahren, Box-Modell und Layout-Stilsatz und verwirft `value` aus dem Accessibility-Baum (Test mit gefülltem Eingabefeld).
- [x] Esc im Gast über `before-input-event`: `preventDefault`, Fokus an die App, Ereignis `escape`.
- [x] Schließen in dieser Reihenfolge: Debugger lösen, `removeChildView`, `webContents.close()` ohne `waitForBeforeUnload`, auf `destroyed` mit Zeitgrenze warten; auch eine Seite mit `beforeunload` schließt.
- [x] `closeScope` beim Ende des Fensterbereichs: Fenster schließen mit angehängter View hinterlässt keine Gast-WebContents (E2E).
- [x] Nach 20 Zyklen (je 8 × Absturz, 8 × Schließen, 4 × `beforeunload`) ist `webContents.getAllWebContents()` wie vorher und `app.getAppMetrics()` zeigt keinen zusätzlichen Renderer (Q-03).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Kriterien aus dem Adaptervertrag und dem Lebenszyklus von Spike 03. Partition je registrierter Quelle nach Spike 04 (S9) statt je Fenster und Platz (Vorschlag aus Spike 03); beide Spikes wollen sie wiederverwenden statt je Öffnen neu anlegen (etwa 0,7 MB je Partition bis zum Ende der App). Ob `clearStorageData()` zum Leeren reicht, ist nicht geprüft. Vor dem nativen E2E `node_modules/electron` im Checkout prüfen: Binärdatei und `v8_context_snapshot.bin` passen dort nicht zusammen (Spike 03 und 04, Renderer stürzen ab; `npm ci` sollte es beheben).
- 2026-12-12: Entscheidungen S12–S16 des Nutzers eingearbeitet. Debugger ab dem ersten Laden (S16).
- 2026-12-12: gebaut in Welle 2 (Branch feature/design-studio-10, Commits dd68226f, c5a5cdb8, f369bfce, 498b8401; Merge 1d6aa3b7), Prüfung am Ende. Native E2E geschrieben (tests/e2e/real/browser-host.e2e.mjs, 11 Fälle), noch nicht gelaufen. Dateiquelle und Quellpolicy folgen in 11.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: E2E erzwingt Skalierung 1 (harness.mjs:54); Skalierung 2 nie geprüft; p95-Messung nur bei Skalierung 1, nicht bei 2; E2E prüft NodeRef nach Herkunftswechsel nicht, nur DocumentRef; E2E prüft weder laufende CDP-Aufrufe noch Ende der Freigaben nach Absturz.
