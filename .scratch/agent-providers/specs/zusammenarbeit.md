# Zusammenarbeit

Beispiel für Ticket 42. Claude bearbeitet den Login. Codex prüft den festgehaltenen Diff lesend. Die Entwicklerin gibt zwei ausgewählte Befunde zurück. Jede Session behält ihre eigene ID. Die Kanten im Verlauf zeigen, was geprüft wurde. Die [Agent Inbox](../../agent-inbox/spec.md) übernimmt Zustellung und Warteschlangen.

## Von der Übergabe bis zur Auswertung

**Q67 · Einstieg** — „Übergeben an …“ öffnet für geeignete Sessions die Wahl von Anbieter oder Vorlage. Original erhalten.

**Q68 · Absicht** — Fortsetzen, Prüfen, Verifizieren, Alternative, Erklären oder eigene Anweisung. Bearbeitbare Vorgaben für Auftrag und Rechte.

**Q69 · Inhalt** — Ziel, aktueller Stand, Entscheidungen, relevante Dateien, Prüfungen, offene Fragen und nächste Aktion als bearbeitbares Dokument.

**Q70 · Erstellen** — Standardmäßig lokale Extraktion ohne Modellaufruf. Manuell schreiben oder nach bewusster Wahl einen Anbieter zusammenfassen lassen. Vorab Ziel und möglichen Verbrauch zeigen.

**Q71 · Vorschau** — Interaktiv immer den konkreten ausgehenden Text, Zielkonto und aufgelöste Anhänge prüfen. Zusammenfassung, Ticket und Dateiverweise vorauswählen. Diffs, Nachrichten und vollständiger Verlauf nur auf Wunsch. Nach Inhaltsänderung neu bestätigen.

**Q72 · Schutz** — Zugangsspeicher und sensible Konfiguration standardmäßig ausschließen. Lokal auf mögliche Geheimnisse hinweisen, Schwärzen und Entfernen erlauben. Keine Vollständigkeit versprechen.

**Q73 · Beziehungen** — Gestartet aus, fortgesetzt aus, verzweigt aus, prüft, verifiziert, Alternative und Folgeauftrag als gerichtete Beziehungen unabhängig von Subagenten und Baumzuordnung speichern.

**Q74 · Ticket** — Umgebung, Ticket bzw. Feature und Ordner vorschlagen. Vor Start änderbar lassen. Das Board zeigt alle verknüpften Sessions.

**Q75 · Gemeinsame Dateien** — Leser parallel erlauben. Bei Leser neben Schreiber auf Änderungen hinweisen. Bei zwei Schreibern warnen und ausdrückliche Bestätigung oder Isolation verlangen. Autonome parallele Bearbeitung standardmäßig isolieren.

**Q76 · Worktree** — Aktuell, vorhanden oder neu auf gewählter Basis. Alternative standardmäßig isolieren. Prüfen und Erklären lesend. Uncommittete Änderungen nur mit ausdrücklicher Auswahl und Vorschau kopieren. Original unangetastet lassen.

**Q77 · Prüfstand** — Live-Ordner, fester Stand inklusive ausgewählter Änderungen, Commit oder Branchvergleich. Revision und Umfang festhalten. Bei beweglichem Stand Änderungen seit Prüfstart anzeigen.

**Q78 · Rückgabe** — Befunde einzeln wählen, Nachricht bearbeiten und Vorschau prüfen. Bei beschäftigter Quelle nur sichere Inbox-Warteschlange anbieten. Keine Terminaleingabe simulieren.

**Q79 · Parallelstart** — Gleichen eingefrorenen Kontext an unabhängig gewählte Ziele geben. Reihenfolge oder unabhängige Antworten wählen. Keine gegenseitige Einsicht ohne Freigabe. Bestehende Parallelitätsgrenzen beachten.

**Q80 · Vergleich** — Vorhandene Teilung für Antworten, Dateien, Diffs, Tests und Dauer nutzen. Verbrauch über die eigene Kostenansicht vergleichen. Keine automatische Rangliste.

**Q81 · Synthese** — Ausgewählte Ergebnisse und bearbeitete Anweisung nach Vorschau an eine neue Session senden. Alle Quellen verknüpfen.

**Q82 · Ablaufvorlagen** — Über Inbox und bestehende Automation Anbieter, Modell, Fähigkeiten, Kontextregeln, Isolation, Kontrollpunkte, Grenzen, Fehler und Wiederholungen pro Schritt konfigurieren. Keine zweite Ausführungssteuerung.
