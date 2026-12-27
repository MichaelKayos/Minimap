# Das Design Studio zeigt Seiten in einer WebContentsView mit CDP

Jeder Browser-Tab des Design Studios ist eine eigene `WebContentsView` im Fenster der App, mit eigenem Renderer-Prozess, ohne Preload der App, mit `sandbox` und einer flüchtigen Partition. Der Hauptprozess liest die Seite über `webContents.debugger` (Chrome DevTools Protocol): Hit-Test, Box-Modell, Accessibility-Ausschnitt, Stilwerte, Aufnahme. Die View liegt über einer Gastfläche der Oberfläche, deren Rechteck die Oberfläche meldet. Öffnet die App über der View einen eigenen Dialog oder eine Schublade, friert sie die View als Aufnahme ein und verbirgt sie.

Die Vorschau von HTML-Dateien im Explorer bleibt beim abgeschotteten `iframe` aus [ADR 0018](0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md). Diese Entscheidung gilt nur für das Studio.

Warum: Das Studio markiert Elemente, nimmt Bereiche auf und zeigt Dev-Server mit HMR auf fremder Herkunft (Spec Q4). Der Rahmen aus ADR 0018 hat schon einen eigenen Renderer-Prozess, und `WebFrameMain.executeJavaScript` läuft darin. Für das Studio fehlt ihm trotzdem:
- Ein Skript im Rahmen sieht nur, was das DOM sagt. In der Welt der Seite kann die Seite überschreiben, worauf es sich stützt (ADR 0018: `addEventListener`, `closest`); eine isolierte Welt (`executeJavaScriptInIsolatedWorld`, nicht geprüft) schützte die Hilfsfunktionen, gäbe aber weder Rolle und Namen aus dem Accessibility-Baum noch Treffer ohne Klick der Seite.
- Kein Accessibility-Baum, kein Box-Modell aus dem Layout und keine Aufnahme mit Zuschnitt aus dem Hauptprozess.
- Keine eigene Session: Cookies, Speicher und Netzregeln lassen sich nicht je Tab trennen.
- Die CSP des Rahmens sperrt das Netz; ein Dev-Server mit HMR läuft darin nicht.

`WebContents` mit `webContents.debugger` haben das alles: CDP liest aus dem Renderer selbst, nicht aus der Seite. `<webview>` rät Electron ab, ein externer Browser wäre eine zweite Oberfläche.

ADR 0018 hatte die eigene View aus zwei Gründen verworfen. Beide sind gemessen (Spike `design-studio/03`, Electron 45.7.0, Windows 11, Bericht [`03-webcontentsview-cdp.md`](../../.scratch/design-studio/research/spikes/03-webcontentsview-cdp.md)):
- **„Liegt über Dialogen und Menüs.“** Stimmt für HTML der App: Ein Dialog der Oberfläche ist unter der View unsichtbar. Menüs von Electron (`Menu.popup`) sind Fenster des Systems und liegen darüber. Für Dialoge und Schubladen trägt der Rückfall „eingefrorene Aufnahme“: `capturePage` → Bild in die Gastfläche → `setVisible(false)`, mit `docs/clickdummy.html` als Seite im Median 105 ms (JPEG, Skalierung 2, p95 135 ms) und 72 ms (Skalierung 1); zurück 50 ms. Eine zweite, durchsichtige View der App über dem Gast geht auch (6,6 ms zum Umschalten), braucht aber einen weiteren Renderer und bleibt verworfen.
- **„Ihre Lage müsste von Hand dem Layout folgen.“** Stimmt, ist aber klein: Rechteck der Gastfläche in CSS-Pixeln × Zoom der App = Lage in DIP. Die Oberfläche meldet bei `ResizeObserver`, `resize` (auch beim Zoomen) und Wechsel von `devicePixelRatio`; die View folgt einem Resize im Median nach 16–26 ms. Abweichung höchstens 2 Bildpixel (1 DIP) bei Zoom 0,8 bis 1,5, Skalierung 1, 1,25, 1,5 (erzwungen) und 2 sowie beim Wechsel zwischen Bildschirmen mit Faktor 2 und 1. Mit Kanten nach außen gerundet bleibt bei Skalierung 2 keine Lücke; bei 1,25 und 1,5 löst die Messung Lücken unter 1 DIP nicht auf.

Verworfen:
- `iframe` wie in ADR 0018: Skripte sehen nur das DOM, kein Accessibility-Baum und keine Aufnahme mit Zuschnitt aus dem Renderer, keine eigene Session, kein Netz.
- Electron `<webview>`: von Electron nicht empfohlen, Architektur im Umbau.
- Eigenes Vorschaufenster (ADR-B01 als Rückfall): nicht nötig, solange Lage, Überlagerung und Abbau tragen; bleibt Rückfall, falls macOS scheitert.
- Durchsichtige zweite View der App für Dialoge: geht, aber ein zweiter Renderer der App mit eigenem Zustand für jeden Dialog.

Regeln, die aus den Messungen folgen:
- Lage: Kanten nach außen runden (`floor` links und oben, `ceil` rechts und unten). Mit `round` bleiben bei Zoom 0,8 und 1,25 Streifen der Gastfläche sichtbar (2.119 und 1.420 Bildpixel).
- Der Zoom der App wirkt nicht auf den Gast (eigene Partition, Gast-Zoom bleibt 1). Die Breite der View ist die Layoutbreite der Seite; eine View mit 390 DIP schaltet die Media Query um.
- Überlagerung: erst aufnehmen und malen, dann verbergen; nicht `removeChildView`, sonst hängen `capturePage` und `Page.captureScreenshot`. Bei verborgener View geht `DOM.getNodeForLocation` weiter, `Page.captureScreenshot` nicht. Auswahl auf der eingefrorenen Aufnahme nimmt das Bild von vor dem Verbergen.
- CDP: jeder Aufruf mit Zeitgrenze. Nach einem Absturz bleibt `isAttached()` wahr, ohne `detach`-Ereignis, und Befehle hängen bis zum Neuladen. `backendNodeId` gilt nur für ein Dokument; nach einer Navigation mit Prozesswechsel bezeichnet dieselbe Zahl einen anderen Knoten (gemessen: vorher ein Knopf, danach `<html>`). Referenzen tragen darum Tab und Dokumentgeneration.
- Abbau: Debugger lösen, View abnehmen, `webContents.close()` ohne `waitForBeforeUnload`. Nur abnehmen lässt den Gast leben; ein geschlossenes Fenster schließt seine Gäste nicht mit. Der Bereich des Fensters schließt sie selbst.
- Partitionen (Beobachtung, keine Regel; die Policy gehört zu SP-02): Mit einer neuen flüchtigen Partition je Öffnen wuchs der Hauptprozess in 20 Zyklen um 20 MB, mit einer gemeinsamen um 6 MB (je eine Messung des Working Set). Vorschlag: Partitionen je Fenster und Platz wiederverwenden und beim Schließen leeren; ob `clearStorageData()` dafür reicht, ist nicht geprüft.
- Fokus: Ein Klick in den Gast nimmt der App den Fokus; Esc erreicht die App nur über `before-input-event` am Gast. Verbergen der View lässt den Fokus ins Leere fallen; die App holt ihn ausdrücklich zurück.

Grenzen:
- Gemessen nur unter Windows 11, nicht im gepackten Paket und nicht mit echter Tastatur. macOS und Linux sind nicht gemessen; ADR-B01 verlangt den Nachweis in der gepackten App unter Windows und macOS (Ticket `design-studio/22`).
- Ein Dialog der App erscheint über einer echten Seite mit etwa 0,1 s Verzug (Skalierung 2), solange die Aufnahme läuft.
- Der Accessibility-Baum gibt Werte von Eingabefeldern heraus; der Adapter verwirft sie (Konzept: keine Eingabewerte).

Grundlage: [Spec Q4](../../.scratch/design-studio/spec.md), [Konzept §7 und §12](../../.scratch/design-studio/specs/design-studio.md), Ticket `design-studio/03`; Engine entschieden am 11. Dezember 2026 (Q4), Begründung aus dem Spike vom 12. Dezember 2026.
