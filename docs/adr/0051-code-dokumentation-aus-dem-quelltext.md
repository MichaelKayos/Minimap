# Code-Dokumentation aus dem Quelltext, mit TSDoc und TypeDoc

23. Dezember 2026 · Vorgeschlagen. Ticket: [infrastructure/39](../../.scratch/infrastructure/issues/39-code-dokumentation.md), Rezept: [Code dokumentieren](../howto/code-dokumentieren.md).

**Ausgangslage.** Unter `src/` stehen rund 23.800 Doc-Kommentare, und etwa 2.000 Dateien erklären sich in einem Kopfkommentar. Lesen konnte man das nur Datei für Datei. Agenten öffnen ganze Dateien, um einen Vertrag zu finden.

**Entscheidung.**

- **Der Kommentar am Code ist die einzige Quelle.** Die Seiten entstehen aus den Doc-Kommentaren und den Dokumenten unter `docs/`. Sie liegen in `artifacts/code-doku/`, das Git ignoriert: Niemand kann sie von Hand ändern, und sie veralten nicht im Repository.
- **TSDoc als Syntax, geprüft von ESLint** (`tsdoc/syntax`), ohne Ausnahmen.
- **TypeDoc erzeugt die Seiten**, mit eigenem Plugin und Theme in `scripts/code-doku/`: eine Seite je Modul, Übersichten je Ordner, Kopfkommentare ohne `@packageDocumentation`, Vue-Komponenten mit Props und Ereignissen, automatische Links für Symbole, Dateien und ADRs.
- **Agenten lesen den Quelltext, nicht die Seiten.** `npm run code-doku:suche` gibt Signatur, Kommentar und Fundstelle direkt aus den Dateien, ohne Bau.
- **Keine Pflicht für jeden Export.** Pflicht ist ein Kommentar an den Grenzen: Ports, Verträge und die Einstiege der Funktionen im Hauptprozess.
- **Ein eigener Workflow** baut die Seiten und legt sie als Artefakt ab. Er gehört nicht zu „CI grün“.

**Warum.** TypeDoc liest die Typen des Compilers, ist erweiterbar und unterstützt die TypeScript-Version des Repos. Eine Pflicht für jeden Export brächte Tausende Kommentare, die den Namen wiederholen.

**Verworfen.**

- **Erzeugte Markdown-Dateien im Repository:** Konflikte in jedem Pull Request, und sie laden zum Ändern von Hand ein.
- **API Extractor mit API Documenter:** gedacht für ein Paket mit einem Einstieg, nicht für eine App mit Tausenden Modulen.
- **VitePress mit TypeDoc-Markdown:** eine zweite Werkzeugkette für dieselben Seiten.
- **`@packageDocumentation` in jede Datei:** 2.000 geänderte Dateien ohne neue Aussage.

**Folgen.**

- Der volle Bau dauert Minuten und braucht mehrere Gigabyte Speicher; für die Arbeit gibt es die Vorschau eines Ordners.
- Plugin und Theme hängen an der API von TypeDoc. Eine neue Version prüft der volle Bau.
- Die Seiten werden vorerst nicht veröffentlicht (Entscheidung des Nutzers, 23. Dezember 2026). GitHub Pages trägt den PR-Bericht; eine Veröffentlichung dort ersetzte ihn.
