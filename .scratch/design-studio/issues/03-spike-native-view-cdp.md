# 03: SP-01: WebContentsView, CDP und Überlagerung prüfen

**What to build:** Mit Electron 45.7.0 nachweisen, dass eine `WebContentsView` in der Browser-Ansicht Lage, Fokus, Dialoge und Teardown trägt, und das ADR zur Engine schreiben (Q4).

**Type:** research

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §7, §12 SP-01, ADR-B01.

## Abnahmekriterien

- [ ] Bounds bei DPI-Wechsel, App-Zoom und Resize auf Windows und macOS gemessen.
- [ ] Dialoge, Menüs und Schubladen über der View: native Lösung oder eingefrorene Aufnahme als Rückfall demonstriert.
- [ ] CDP-Attach/Detach, DOM-Hit-Test, Box-Modell, Accessibility-Ausschnitt und Screenshot gegen 45.7.0 geprüft.
- [ ] Crash und Schließen hinterlassen keine Gast-WebContents (20 Zyklen).
- [ ] ADR unter `docs/adr/` begründet die Abweichung von der iframe-Entscheidung der HTML-Vorschau.
- [ ] Minimaler Adaptervertrag für Ticket 10 beschrieben.

## Comments
