# 03: SP-01: WebContentsView, CDP und Überlagerung prüfen

**What to build:** Mit Electron 45.7.0 nachweisen, dass eine `WebContentsView` in der Browser-Ansicht Lage, Fokus, Dialoge und Teardown trägt, und das ADR zur Engine schreiben (Q4).

**Type:** research

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §7, §12 SP-01, ADR-B01.

## Abnahmekriterien

- [ ] Bounds bei DPI-Wechsel, App-Zoom und Resize auf Windows und macOS gemessen.
- [x] Dialoge, Menüs und Schubladen über der View: native Lösung oder eingefrorene Aufnahme als Rückfall demonstriert.
- [x] CDP-Attach/Detach, DOM-Hit-Test, Box-Modell, Accessibility-Ausschnitt und Screenshot gegen 45.7.0 geprüft.
- [x] Crash und Schließen hinterlassen keine Gast-WebContents (20 Zyklen).
- [x] ADR unter `docs/adr/` begründet die Abweichung von der iframe-Entscheidung der HTML-Vorschau.
- [x] Minimaler Adaptervertrag für Ticket 10 beschrieben.

## Comments

- 2026-12-12: Spike auf Branch `spike/design-studio-03`, Bericht [03-webcontentsview-cdp.md](../research/spikes/03-webcontentsview-cdp.md), Entscheidung [ADR 0020](../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md). Go mit Bedingungen (Spec S6). Gemessen unter Windows 11, Electron 45.7.0, nicht gepackt: Lage bei Zoom 0,8–1,5, Skalierung 1/1,25/1,5/2 und echtem Wechsel 2 ↔ 1 auf höchstens 1 DIP, Einfrieren bis verborgen mit Clickdummy Median 105 / p95 134 ms (Skalierung 2, JPEG), CDP-Teile gehen, 20 Abbauzyklen ohne Reste. Befunde für Ticket 10: CDP hängt nach Absturz, `backendNodeId` gilt über Dokumente hinweg, der AX-Baum liefert Eingabewerte, das Fenster schließt seine Gäste nicht.
- Offen: Kriterium 1 nur unter Windows erfüllt; macOS (Retina, Wechsel auf Faktor 1, Vollbild, Fensterecken), Linux und das gepackte Paket misst Ticket 22. Nicht geprüft: echte Tastatur und Menükürzel zwischen App und Gast, Bildschirmleser, Flackern beim Umschalten. Der Spike-Code bleibt auf dem Branch und wird nicht nach `main` gemergt.
