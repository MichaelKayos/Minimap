---
stage: verify
---

# 04: Eigene Prüfseite für die Abnahme

**What to build:** Eine eigene Ticketansicht im Hauptbereich zeigt Auftrag, priorisierte Befunde und den Worktree-Diff. Sie nutzt das Prüfmodell aus 27 und den Urteil-Leser aus 06.

Plan: [Prüfen und Abnehmen](../spec.md), Q11, Q14, Q23, Q26, Q28, Q36, Q49, Q53, Q54, Q65, Q71, Q77, Q78. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** aenderungen-pruefen/06, 27, 06, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Hauptansicht ist per Ticket-ID erreichbar. Die bestehende Detailansicht für Tickets in der Prüfspalte bietet den Einstieg „Prüfen“ und bleibt ansonsten unverändert. Eine leere Auswahl beendet die Ansicht kontrolliert. Der Backlog-Einstieg folgt in pruefliste/01.
- [x] Auf der Prüfseite die Zählung („4 nachgewiesen, 1 gemeldet, 1 Klärungsbedarf“) und die Änderungen des Tickets („12 Dateien, +340 −88“), ein Klick öffnet sie in „Änderungen prüfen“; ohne Worktree „Kein Worktree“, ohne bekannte Basis „Basis unbekannt“, keine Zahl.
- [x] Das jüngste Urteil einer Review-Session (`Review: abnehmen` oder `Review: zurückgeben` unter `## Comments`, Q14) steht oben als Wort, mit Datum und Begründung im Tooltip.
- [x] Der Stand wird beim Öffnen und bei Meldungen des Worktree-Beobachters neu bestimmt, nie in einem eigenen Abstand; die Entscheidung liegt als reine Funktion in `src/shared/`.
- [x] UI-Texte nur aus dem Katalog (de, en); Unit-Tests für die reine Funktion und die Komponente, ein E2E-Fall mit einem Fake-Worktree.
- [x] Der Auftrag bleibt über den Kriterien aufgeklappt. Der Stand ist links am Kriterium ausgerichtet, jeder Beleg direkt darunter. Nicht abgehakte Kriterien zeigen zusätzlich „Offen“. Text und Belege bleiben auch bei schmalen Fenstern vollständig lesbar (Q26).
- [x] Im Reiter „Änderungen“ liegen Beschriftung sowie Anzahl der Dateien und Zeilen auf einer Grundlinie. Der Reiterwechsel verschiebt die Leiste nicht (Q28).
- [x] Den Stand aus 15 mit Kriterien, Designentscheidungen und verknüpften Prototypen anzeigen. Die Prüfseite zeigt auch entfernte Anforderungen und macht Änderungen gegenüber diesem Stand erkennbar (Q33).
- [x] Nur „Nachgewiesen“ ist anfangs zusammengefasst. Die Zählung trennt die drei Zustände und stimmt mit den aufklappbaren Kriterien überein (Q36, Q38).
- [x] Auf der Abnahmeseite ist genau eine zum Zustand passende Handlung hervorgehoben (Q53). Bei einer offenen Abweichung, ausstehenden Antwort oder ungeklärten Korrektur bleibt „Abnehmen“ nachrangig.
- [x] Gemeinsame Ursachen sind gebündelt. Die einzelnen Befunde bleiben vollständig erreichbar. Der Balken ist eine Anzeige, die Tastatur erreicht die nächste Handlung ohne einen Tabstopp pro Kriterium (Q54).
- [x] Zunächst die Reiter Abnahme und Änderungen einbinden. Der gemeinsame Reiterrahmen nimmt später Notizen, Runbook und den Link zur Führung auf. Kein funktionsloser Platzhalter.
- [x] Die Dateiprüfung zeigt den unabhängigen Akzeptanzzähler aus aenderungen-pruefen/06. Die letzte Datei ist über einen einheitlichen Link erreichbar. Keine zusätzliche Erklärung des Buttons „Datei akzeptieren“.
- [x] Komponententests prüfen Statusreihenfolge und Fokus bei mehreren Befunden. Für noch nicht eingebaute Aktionen den nächsten verfügbaren Prüfweg anbieten.
- [x] Die Übersicht verwendet das Modell aus 27. Je Befund führt eine Aktion zur verfügbaren Quelle. Der einheitliche Inhaltsrahmen hält die Reiter bei gleichbleibender Breite positionsstabil.

## Comments

- 2026-12-15 · Die weiteren Bedienwege werden in eigenen Tickets angebunden. Der Übergabeplan ordnet jeder Erweiterung ihre Kriterien zu.

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 220302f7d, c14e2edd5, caf51692b · gebaut in Welle 6, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Erklärsätze im Katalog zu Statusphrasen gekürzt (7d3f5600d)
- 2026-12-17 Review-Befund behoben: Non-null-Assertions auf leere Abfragen abgesichert (e05ae1a74)
- 2026-12-17 Review-Befund behoben: außerhalb der Prüfspalte hebt der erste Befund hervor (Q53); Prüfaktionen der Kriterien mit einem Tabstopp und Pfeiltasten (Q54) (bf871459a)
- 2026-12-17 Review-Befund behoben: gesperrter aktiver Prüfknopf (Entwurf vergleichen) behält Tabstopp und Fokus (12dcbf477)
