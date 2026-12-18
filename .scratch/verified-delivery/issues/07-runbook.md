---
stage: verify
---

# 07: Runbook für die Auslieferung eines Tickets

**What to build:** Auf der Prüfseite zeigt „Runbook“ die Schritte bis zur Auslieferung eines Tickets (Q27). Entwurf im [Clickdummy](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&runbook).

Plan: [Prüfen und Abnehmen](../spec.md), Q27, Q71, Q72. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Reiter „Runbook“ gehört zum geöffneten Ticket. Die Übersicht zeigt die Reihenfolge, die Anzahl erledigter und verbleibender Schritte und den Stand jedes Schritts als Wort.
- [x] Pull Request, Befehl, Deployment und manueller Schritt sind unterscheidbar. Je nach Art sind Referenz, Umgebung, Befehl und Details sichtbar.
- [x] Die Auswahl zeigt den vollständigen Schritt auch bei schmalen Fenstern. Tastatur und Screenreader erreichen alle Schritte.
- [x] Schritte sind durchsuchbar. Die Ansicht kann erledigte Schritte ausblenden. Ein leeres Runbook und eine Suche ohne Treffer haben unterschiedliche leere Zustände.
- [x] Ein Schritt lässt sich hinzufügen, bearbeiten und im Status ändern. Der Fortschritt wird danach aktualisiert. Der Status des Tickets bleibt davon unabhängig.
- [x] „Befehl kopieren“ kopiert den Befehl. Die Ansicht führt keinen Befehl aus, löst kein Deployment aus und ändert keinen Pull Request.
- [x] UI-Texte kommen aus dem deutschen und englischen Katalog. Tests decken Fortschritt, Auswahl, Filter und die Trennung nach Ticket ab.
- [x] Die Kopfzeile und der Hinzufügen-Button stehen an derselben Stelle wie bei den Prüfnotizen. Die Auswahl bleibt beim Wechsel zwischen Reitern erhalten (Q71).
- [x] Die Begleitdatei nach Q72 über eine validierte Route lesen und mit Versionsprüfung schreiben. Ein fehlender Stand ist leer, ein ungültiger Stand oder Schreibkonflikt bleibt unangetastet. Tests prüfen erneutes Öffnen und eine externe Änderung.
- [x] Über die Ticketdetails eines geschlossenen Tickets das Runbook öffnen und den manuellen Status ändern, ohne das Ticket wieder zu öffnen. Komponenten prüfen Auswahl per Tastatur und zugängliche Namen.
- [x] Den Reiter auf der Prüfseite einbinden. Tests prüfen Tastaturauswahl und zugängliche Beschriftung der Schritte sowie die Detailansicht unter dem gewählten Schritt auf schmalen Flächen.

## Comments

- 2026-12-15 · Q72 legt Speicherung, Statusquelle und Zugang nach der Abnahme fest. Für die manuelle Gegenprobe einen langen Befehl und einen schmalen Bereich verwenden.

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · a130c4f79, 52eb85dba · gebaut in Welle 7, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Schrittart in der Liste auch neben der Referenz sichtbar, Test (0aad213d7)
