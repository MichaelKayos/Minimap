# Design und Bedienung

**Die Freigabekarte ist das beste Vorbild für die übrige Anwendung.** Sie beantwortet selbst bei 380 px, was wo geschieht, wie weit die Entscheidung reicht und wie man ablehnt. Nutzerblasen rechts, ruhige Leseachse links und der kompakte Composer bleiben. Die größte Verbesserung ist mehr Orientierung beim Wechsel der Arbeitsfläche.

![Schmale Freigabe mit vollständigem Befehl](../assets/freigabe1.png)

## Visuelle Kritik

Unabhängige Impeccable-Heuristik A, 29/40. Einzelwerte auf der Skala 0–4 in Reihenfolge der zehn Heuristiken. Status 3, Sprache 3, Kontrolle 4, Konsistenz 2, Fehlervermeidung 3, Wiedererkennen 2, Effizienz 3, Reduktion 3, Fehlerbehebung 3, Hilfe 3. Das ist eine qualitative Einschätzung anhand der Belege. Ein besserer Messwert ist, ob der Nutzer nach einem Wechsel den richtigen Auftrag ohne erneutes Öffnen findet.

| Beobachtung | Auswirkung und Entscheidung |
|---|---|
| [Projekt mit 1720 × 980](../assets/projekt.png) und [Electron unter Windows](../assets/electron.png) | Kachelstatus als Wort und Punkt, eindeutige Titel, sparsame Rahmen. Karten, Menü und Sidebar ordnen sich der Arbeit unter. Die vier gleich breiten Reiter zeigen trotzdem „Work“ neben „Work…“, deutsch zusätzlich „Datei…“. IR-12 hat Vorrang vor kosmetischen Änderungen. |
| [Menü bei 1366 × 768](../assets/menue.png) | Der rechte Menürand endet rund 220 px links vom Auslöser. NativePopover.vue:25–43 richtet auch Kopfaktionen am Formular aus. Das verdeckt Text. Nur Kopfmenüs am Auslöser ausrichten, Begleitflächen und neue Aufträge gruppieren. „Changes“ als Zweitzugang im schmalen Feld behalten. P3, optionale Verfeinerung innerhalb IR-12. |
| [Übergabe prüfen](../assets/terminal.png) und [Abbrechen](../assets/zurueck.png) | Ziel und expliziter Versand sind klar. Escape erhält „Keep this draft“ und setzt Fokus auf die Session-Aktionen zurück. Der Mock belegt die Darstellung. IR-08 betrifft die Berechtigung dahinter. „Continue elsewhere“ und „Anderswo fortsetzen“ suggerieren denselben Thread. „Hand off work…“ und „Arbeit übergeben …“ passen zum Dialog. |
| [Warteschlange](../assets/sidebar-380-queue.png) und [Anbieter](../assets/providers.png) | Laufende Arbeit ist steuerbar. Am engsten Punkt blendet NativeChatIdentity.vue:72 den Anbieter und Ticketknopf aus. Dateibezüge verlieren bei Kürzung das unterscheidende Ende. Kurze Nummer, vollständige Endung und zugängliche Details erhalten. Keine zusätzliche Symbolreihe. |
| [Heller Reader](../assets/hell.png) und [geteilte Bearbeitung](../assets/geteilt.png) | Die größere Schrift im Dokument, zurückhaltende Gliederung und getrennte Quellansicht machen längeres Lesen plausibel. Tabellen, Mermaid, KaTeX, Bilder und Quellbezug unterstützen Spezifikationen. Die technische Unterscheidung zwischen HEAD, ungesicherten Änderungen und letzter Review-Fassung braucht im Vergleich verständliche Herkunft und Zeitpunkt. Kein Ersatz für komplexe Office-Formate. |
| [Skript bestätigen](../assets/preview-confirm.png) und [Element übernehmen](../assets/preview-element.png) | Der Zwischenschritt ist bei lokaler Codeausführung sinnvoll. Beim bloßen Wechsel zwischen Ansicht und Entwurf genügt Rückkehr ohne weitere Bestätigung. IR-04/17 schützen ungesicherte Inhalte. |

## Technischer Audit B

| Dimension | Wert von 4 | Beleg und Einschränkung |
|---|---|---|
| Zugänglichkeit | 3 | Alle 21 Tabstopps der deutschen Freigabe bei 380 × 768 sichtbar, 2–3 px Fokusmarkierung. Befehl, Ablehnen, Einmal erlauben, Eingabe in dieser Reihenfolge. Fokus auf Karte statt Kind beachten. Screenreader nicht getestet. |
| Leistung | 3 | Flotte Folgeeingaben im Reader, längerer Chat wächst im DOM. [Messwerte](performance.md). |
| Farben und Themen | 3 | Textkontrast Reader dunkel 15,99, hell 15,09, Papier 10,98 zu 1. Links 11,68/7,28/7,19. Webtest markdown-theme prüft zusätzlich Auswahl, Syntax und Fokus. Kein globaler heller App-Modus nachgewiesen. |
| Anpassung | 2 | Statuskontext im schmalen Chat entfällt. Bei 200 % und geringer Höhe wird Scrollen nötig. Beide Freigaben bleiben per Tastatur erreichbar. |
| Gestaltungsqualität | 3 | Kleine Proportionen und differenzierte Flächen passen zur langen Nutzung. Kein Grund für größere Radien, dekorative Verläufe oder eine neue Chatgestaltung. |

Impeccable-Detektor 0.1.36 an zwei Webzielen bei 380 × 768 und 1440 × 900. Im Freigabezustand kein Treffer, im Projekt „Worktree“ 3,7 zu 1 für eine deaktivierte Checkbox (WorktreeSwitch.vue:60,102–104). Das ist kein belegter AA-Verstoß. Drei Radius-Hinweise in NativePreviewAddress.vue:48, native-preview.css:65 und SidePanel.vue:271 betreffen 5/6 px. Kein eigenes Ticket. Hover, ausgewählt, deaktiviert und Fokus nutzen verschiedene Flächen beziehungsweise Rahmen. Kein vollständiger Kontrastnachweis aller Kombinationen oder Prüfung mit Windows-Kontrastdesign.

## Skalierung, Fokus und Sprache

- [125 %](../assets/fokus1.25.png), [150 %](../assets/fokus1.5.png), [200 %](../assets/fokus2.png) bilden ein Feld mit 380 CSS-Pixeln und entsprechend 614, 512 und 384 Pixeln Höhe in Chromium ab. Die Taste Tab erreicht beide Entscheidungen. Nach Umschalt+Tab endet „Ablehnen“ bei 200 % an y=383,9 von 384. Etwas Scrollabstand für den Fokusrahmen einplanen. [CSS-Zoom der Teilung](../assets/geteilt2.png) ist ein zusätzlicher Belastungstest. CSS-Zoom verändert die Dokumenthöhe, er beweist keinen Electron-Fehler.
- [Überlagerung der Titelleiste](../assets/b-zoom.png) im Webaufbau bei 640 × 420 und CSS-Zoom 200 %. Bei 380 px Gesamtbreite reicht der Ordnerinhalt bis x=228 in den Statusbereich x=168–232. src/main/windows/window-state.ts setzt 640 × 420 als Minimum. Ein 380-px-Feld ist kein 380-px-Fenster. Im Paket vor Einstufung nachstellen. Bei Bestätigung in TitleBar.vue:174–193,289–297 und FolderSwitcher.vue:209–240 Statusplatz reservieren.
- Deutsch und Englisch mit langer Referenz, Tastatur, Escape, reduziertem Bewegungswunsch, Auswahl, Scrollen und wechselnder Feldbreite geprüft. Deutschsprachige Inhalte in englischen Beispielen sind Nutzdaten. Der Status braucht weiter Text. Leerer Start, fehlende CLI, blockierte Anmeldung, Freigabe, Rückkehr und Erfolg wurden in getrennten Fällen geprüft. Für VoiceOver, NVDA, macOS-Menüs und Fokus nach nativem Gastwechsel fehlt die manuelle Abnahme.
- Für häufiges Arbeiten reichen zwei direkte Verbesserungen. IR-12 macht Ziele unterscheidbar. IR-08 lässt die angezeigte Übergabe tatsächlich zu. Der Fokus liegt auf dem Erhalt des Arbeitskontexts.

Questions skipped: Der Auftrag endet bei der gemeinsamen Planprüfung. Es gibt keine für die Untersuchung notwendige offene Designentscheidung.
