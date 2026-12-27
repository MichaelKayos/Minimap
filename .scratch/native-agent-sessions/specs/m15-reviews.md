# Reviews aus dem Arbeitsstand

Designabgleich vom 17. Dezember 2026 mit der Session „Reviews durchführen“ zu [PR #68](https://github.com/MichaelKayos/Minimap/pull/68). Geprüfter Quellstand des Prüfflusses [f972a7e80](https://github.com/MichaelKayos/Minimap/tree/f972a7e8066b38f5c767cf4b39d4b98239595973). [M15-Demo öffnen](../prototype/m15/clickdummy.html#reviews). Die gemeinsame Gestaltung ist mit D49 angenommen. D50–D54 präzisieren die Übergänge.

## Ein Einstieg, eine Prüfung

Der Reiter „Reviews“ sitzt neben „Sessions“ im Detail. Er zeigt zugeordnete Tickets im aktuellen Ordner. Gezählt werden die offenen Prüftickets. Entschiedene Tickets bleiben getrennt erreichbar. Ein Arbeitsstand ohne Bezug bietet eine Zuordnung und den Weg zum Backlog. Ohne Prüfticket gibt es keine Ticketabnahme. Der Einstieg im Feature Backlog bleibt für die ordnerweite Arbeit erhalten.

„Änderungen“ auf dem Arbeitsstand betrifft Beiträge und Konflikte an dessen Inhalt. „Änderungen“ in der Abnahme betrifft die geprüfte Dateifassung. Weder die Annahme eines Agentenbeitrags noch eine Nachricht, ein Merge oder der Abschluss eines Arbeitsstands entscheidet über ein Ticket. Ein Ticketurteil verändert keine Freigaben, löst keine Veröffentlichung aus und schließt das Vorhaben nicht.

## Was M15 und der Prüfbereich jeweils verwalten

| Gegenstand | Führender Bestand | Verhalten |
| --- | --- | --- |
| Zuordnung | M15 · Arbeitsstand-ID und Referenz auf Umgebung plus vollständigen Ticketpfad | Mehrere Arbeitsstände können dasselbe Ticket referenzieren. Feature, Branch und Worktree liefern Kandidaten. Bei Mehrdeutigkeit ausdrücklich wählen. Keine Zuordnung anhand einer Nummer allein. |
| Prüfliste und Ergebnis | PR #68 · board.reviewTickets, Prüfbelege und Entscheidungsquittungen | Schnittmenge der zulässigen Ticketverweise mit der Prüfliste bilden. Je Pfad einmal zählen. „Prüfung läuft“, „Prüfung begonnen“ und „Prüfung pausiert“ beschreiben den Ablauf. „Nachgewiesen“, „Gemeldet“ und „Klärungsbedarf“ beschreiben die Belege. Ein fehlender Eintrag ist kein Nachweis einer Abnahme. |
| Geprüfte Fassung | PR #68 · Tickethash, konkrete Arbeitskopie, HEAD und Patch-Fingerabdruck | Die Arbeitsstandversion ersetzt keinen Prüfstand. Bei veraltetem oder unbekanntem Stand auf Klärung verweisen. Erneute Prüfung nach Nacharbeit behält die frühere Herkunft. |
| Prüfseite und Navigation | PR #68 · ReviewPage, TicketReview, SidebarReviewList, workflow-navigation | Aus der gefilterten Liste per openReview(path) zur bestehenden Prüfseite. Erst dort wechselt die linke Navigation zur Ticketliste. Abnahme, Änderungen, Prüfnotizen und Runbook bleiben beim Prüffluss. |
| Einzelprüfung und Serie | PR #68 · guide und review-series | Einzelklick öffnet das Ticket. Nur „Prüfung starten“ mit bestätigter Auswahl beginnt eine Serie. Vorhandene Serie über resume fortsetzen. Kein stilles Ersetzen, keine Sammelabnahme. |
| Prüfchat | PR #68 · review-chat und EnvironmentRightSidebar | Thread über Umgebung, Ticket und threadId. Optionale Inbox-chatId und native Session-ID getrennt führen. Kein automatischer M15-Anhang im Prüfchat. |

Die genannten Stores liegen unter `src/renderer/src/stores/` im Prüffluss-Branch. Für die spätere Integration zusätzlich `src/shared/workflow/review-list.ts`, `src/shared/workflow/return-history.ts` und `src/shared/agent-inbox/review-thread.ts` gegen den dann integrierten Stand prüfen.

## Rückweg und Unterbrechungen

Die bisherige Route kennt Art und Ticketpfad. Ticket 76 ergänzt einen optionalen Ursprung je Fenster mit Umgebung, Arbeitsstand-ID, Reiter, Fokusziel und Scrollposition. Der Aufrufer aus dem Backlog behält seinen bisherigen Rückweg. Der Ursprung wechselt innerhalb einer Serie nicht mit jedem Ticket. Ist der ursprüngliche Arbeitsstand gelöscht oder der Ordner nicht mehr eindeutig, zur passenden Übersicht mit Hinweis zurückkehren. Keine automatische Bindung an einen gleichnamigen Stand.

Pausieren bleibt im Ticket. Fortsetzen verwendet den gespeicherten Prüfpunkt des bestehenden Guide-Stores. Diff, Leseposition und Notizentwurf werden nicht durch M15 nachgebildet. Der bisherige Guide-Zustand ist fensterbezogen. Wiederaufnahme nach einem vollständigen Neustart darf ohne separaten Nachweis nicht zugesagt werden.

Prüfchat, Git, Studio, Terminal und native Sessions teilen dieselbe rechte Fläche. Bei Rückkehr vorherigen Inhalt, Auswahl, Fokus und Entwurf herstellen. Eine lokale Prüfnotiz startet keinen Agenten. Erst „Senden“ übermittelt die Nachricht. Bei Rückgabe bestimmt der Prüffluss die einbezogenen Notizen und den gewählten Chatstand. Private Inhalte werden weder als Auftrag noch als Anhang automatisch kopiert. Ein Statuswechsel liefert höchstens einen zu prüfenden Anlass gemäß Ticket 62.

## Einordnung und Erprobung

Einzelentscheidungen außerhalb einer laufenden Serie entfernen das entschiedene Ticket aus der Auswahl und führen zum jeweiligen Aufrufer zurück. Eine pausierte Serie bleibt pausiert. Nur der aktive Serienweg springt automatisch zum nächsten Ticket. Bei geringer Breite bleiben die Entwürfe erhalten und die Seitenfläche beim Rücksprung geschlossen. Der Schalter zeigt einen Entwurf an, der Fokus bleibt beim Prüfticket.

Die Integration erfolgt in Welle 3 über [76](../issues/76-review-einstieg.md) und [77](../issues/77-review-ablauf.md). Vor dem Anschluss muss der Vertrag von #68 im gemeinsamen Zielstand verfügbar sein. Keine zweite Implementierung als Ersatz, falls der Branch noch nicht integriert ist. Die unabhängige lokale Zwischenprüfung 60 bleibt davon getrennt. [39](../issues/39-arbeitsstand.md) und [73](../issues/73-m15-gesamtpruefung.md) prüfen die Integration.

Der Clickdummy nutzt einen gemeinsamen Beispieldatensatz für den Tab und das simulierte Backlog. Er zeigt den Übergang in die Prüfung, einzelne Prüfpunkte, Notiz, Rückgabe und die getrennten Chatentwürfe. Er enthält weder den vollständigen Diff und das Runbook aus #68 noch echte Belegvalidierung, Persistenz oder Agentenzugriffe.
