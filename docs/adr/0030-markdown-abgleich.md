# Markdown als bestätigte Austauschfassung abgleichen

16. Dezember 2026 · Für [M15](../../.scratch/native-agent-sessions/specs/m15-entscheidungen.md) beschlossen. Umsetzung und Nachweise stehen aus.

## Anlass

Der lokale private Arbeitsstand und eine Datei in einer konkreten Arbeitskopie können unabhängig verändert werden. Überschriften und Reihenfolgen sind veränderbar. Ein Vergleich allein mit Git HEAD kennt den letzten bestätigten Austausch nicht.

## Entscheidung

Stabile bedeutungsfreie Kennungen für Abschnitte und Einträge stehen in Markdown-Kommentaren. Keine internen Pfade, Konten oder Sessionkennungen als Kennungen verwenden. Drei Fassungen vergleichen – letzte bestätigte gemeinsame Fassung, lokal für diesen Zweck freigegebene Inhalte und aktuelle Datei. Fehlende, mehrdeutige oder doppelte Zuordnungen erfordern einen manuellen Abgleich. Externe Daten begründen weder Rechte noch Werkzeugaufrufe oder Bindungen.

Import und Export erfordern jeweils Vorschau und Bestätigung. Auch frühere Vergleichsseiten unterliegen [aktuellen Rechten](0029-freigaben-und-herkunft.md). Bei Widerruf nur die Entfernung anbieten. Direkt vor der Wirkung Arbeitskopie, Pfad, tatsächliches Ziel, Dateiversion, lokale Revision und Rechte prüfen. Bei Änderung anhalten und Vorschau erneuern. Konflikte folgen [ADR 0028](0028-revisionen-und-loeschung.md).

## Folgen

Dateisystem und lokaler Bestand teilen keine Transaktion. Bei unklarem Ausgang die Datei erneut abgleichen, bevor die gemeinsame Fassung fortgeschrieben oder erneut geschrieben wird. Die technische Prüfung muss konkurrierende Schreiber und ausgetauschte Ziele einschließen. Zusätzliche Metadaten und manuelle Entscheidungen erhalten die externe Bearbeitbarkeit. Keine automatische Anlage durch Verknüpfung, kein automatisches Staging, Commit, Push oder Umschreiben der Git-Historie. Der konkrete Ablagepfad und die Formatsyntax bleiben offen. Mit Ticket 67 festgelegt in [Austauschfassung eines Arbeitsstands](../arbeitsstaende-austausch.md); den Abgleich beider Richtungen beschreibt dort seit Ticket 68 der Abschnitt „Abgleich“.
