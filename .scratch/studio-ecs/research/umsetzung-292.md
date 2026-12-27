# Produktmodell und Architektur in PR #292 prüfen

Geprüfter Produktstand [be7dac10f](https://github.com/MichaelKayos/Minimap/commit/be7dac10fca2d21c6d5c854dd6eecbed74a4bf3b) auf main einschließlich #303. [CI mit Nachlauf](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796). Die Prüfspalte ist eine Einladung zur fachlichen Abnahme. Kein Ticket wurde geschlossen.

## Rundgang

1. **Studio → Produktmodell → Idee.** Eine Kundenanfrage beschreiben. Zwei lokale Vorschläge vergleichen. Zum Prüfen ohne externen Dienst die lokale Variante verwenden. Claude nur nach Prüfung des Einmaldialogs anfragen. Die automatisierten Tests verwenden einen Anbieterersatz.
2. **Objekte.** Einen Typ übernehmen, Absender, Status und Frist bearbeiten, einen Eintrag anlegen, Änderungen speichern und den Bereich neu öffnen. Suche und Auswahl im Index kontrollieren. Eingebaute Markierungen und Workflow-Fassungen sind hier nur lesbar über die Bibliothek.
3. **Bibliothek.** Nach „Status“ suchen. „Eigenschaft“ auswählen und auf „Freigabe prüfen“ wechseln. Zurückkehren und denselben Filter und dieselbe Feldkennung prüfen. Der zugehörige Testgraph enthält eine Bestätigung ohne produktive Wirkung.
4. **Regeln.** „Markierungen“ öffnen. Eine Kopie mit Mindestabstand 32 speichern und lokal aktivieren. Bei 95 und 64 Punkten ändert sich „Zugeordnet“ in „Mehrdeutig“. „Zum Standard zurückkehren“ erhält die Kopie. Ein frei geänderter Testgraph darf die Markierungsregel nicht ersetzen.
5. **Workflows.** Beispiel oder eigene Definition öffnen. In Diagramm und Liste denselben Knoten auswählen. Entwurf, Speichern und Veröffentlichung sind getrennte Schritte. Die Referenzen der 56 Workflow-Tickets sind ein Testbestand.

[Detailansicht mit 1030 Pixeln](../issues/assets/39-bausteindetails-1.png) · [Prüfgraph mit 1280 Pixeln](../issues/assets/39-bausteindetails-2.png) · [Rückweg mit 700 Pixeln](../issues/assets/39-bausteindetails-3.png). Die Bilder zeigen nur ein isoliertes Testprojekt.

## Prüfstände und Grenzen

| Stand | Geprüft | Ergebnis |
| --- | --- | --- |
| 3bd48d156 | Lokaler Gesamtcheck unter Windows | Typen, Lint, Build und Budget bestanden. 23.505 Tests bestanden, 60 übersprungen. Ein Zeitlimit von 5 s in EnvironmentView.worktree-diff.test.ts ließ den Gesamtlauf scheitern. Die Datei bestand danach mit 14 von 14 Fällen. |
| 0e508a790 | Lokale Electron-Prüfung mit Testprofil und nachgebildeten Sessions | 193 von 194 Fällen bestanden im ersten Lauf. Vor dem Öffnen von „Alpha“ lief ein Klick in ticket-weiterschieben.e2e.mjs in das Zeitlimit. Die unveränderte Datei bestand danach mit 3 von 3 Fällen. |
| b32005673 und 6c16bdc8b | Tastatur und reale Oberfläche | Über den Filter zum Freigabebeispiel und zurück. Keine horizontale Überbreite der Modellansicht bei 700, 1030 oder 1280 Pixeln. Die Schnellprüfung der letzten UI-Änderung bestand mit 197 Tests. |
| be7dac10f | Git, App-Start, Workflow-Ereignisse, Modell und SDK | 201 gezielte Tests in 30 Dateien bestanden. Die zehn Ereignisproben bestanden. Der Änderungsvergleich mit main meldete keine gesperrte Architekturgrenze. Die 15 lokalen Komplexitätswarnungen beruhten auf geschätzter Abdeckung. Die Prüfung mit gemessener Abdeckung in der CI bestand. |
| be7dac10f | GitHub Actions | Typen, Format, ESLint, Build, Budget, Unit-Tests, Coverage und fallow bestanden. Die Linux-Gruppe mit studio-vergleich.e2e.mjs meldete beim ersten Lauf einen Fokusfehler. Der Einzelfall und anschließend die vollständigen erneut gestarteten Gruppen bestanden ohne Änderung des Codes oder der Zeitgrenzen. |

Frühere Integrationsläufe meldeten einen ungenutzten Typ, doppelte Exporte, zu große Vue-Blöcke und fehlende Typdeklarationen für die Ereignisherkunft. Die Bereinigung, der gemeinsame Studio-Schreibweg und die erneuerten SDK-Typen sind im geprüften Stand enthalten. Die Prüfschritte mit fehlender Testabdeckung wurden um konkrete Fälle für Aktivierung, Gruppen und die Navigation von der Bibliothek zur richtigen Objektart ergänzt.

## Abgrenzung

Zwölf neue Studio-Aufträge, sieben Architekturkorrekturen, die Entscheidung zu Erweiterungen 50 sowie vier zuvor umgesetzte Aufträge haben Belege erhalten. Der [Implementierungsplan](../specs/autopilot.md) benennt die verbleibenden 31 Studio-Aufträge einschließlich ihrer Abhängigkeiten. [Prozesse und Zusammenbau 13](../../prozesse-und-zusammenbau/issues/13-ereignisstand.md) bleibt ausdrücklich zur persönlichen Abnahme offen. [ADR 0040](../../../docs/adr/0040-gefilterte-ereignissicht.md) entscheidet die Rechtefrage. Die Hostintegration über Erweiterungen 51 ist davon getrennt.

Die Prüfung bedeutet keine Freigabe zur Veröffentlichung, keine echte Teamübergabe und keine Freigabe von Ereigniseingriffen für deklarative Pakete.
