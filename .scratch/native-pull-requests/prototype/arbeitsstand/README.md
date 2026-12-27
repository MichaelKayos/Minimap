# Arbeitsstand und Pull Requests ausprobieren

Im PR-Worktree mit `npm run clickdummy -- native-pull-requests/arbeitsstand` starten. Für eine einzelne lokale HTML-Datei `npm run clickdummy:build -- native-pull-requests/arbeitsstand` ausführen und im Unterordner dist die Datei clickdummy.html öffnen.

## Durchlauf

1. **#start** · „Rechnungen exportieren“ zeigt Composer, Historie, PRs und Änderungen. Einen Entwurf eingeben, zur Vorschau wechseln und zurück. Unter „Neuen PR erstellen“ eine Basis wählen, senden und das Detail öffnen.
2. **#neu** · Eine Nachricht senden. Aus der Session in den Arbeitsstand oder direkt zum PR wechseln. Den lokalen Draft nach Vorschau veröffentlichen.
3. **#liste** · Titel suchen, Favorit setzen, Board öffnen und über das Sidepanel zu #41 wechseln. „Import korrigieren“ hat noch keinen lokalen Arbeitsstand.
4. **#detail** · Die sechs Tabs prüfen. Oben die Stufe wechseln, über „Entwicklung“ die Autopilot-Auswahl öffnen.
5. **#pilot** · Nur zwei Tickets auswählen. Nach der Übergabe die Aufträge prüfen und abschließen. Im Modus Assistiert entsteht nur eine Vormerkung in der Diskussion.
6. **#review** · Den fehlerhaften Firmennamen in #41 vergleichen. Korrektur anfordern, nachprüfen, freigeben, Merge separat bestätigen. Die Vorschau bleibt offen. Unter „Pull Requests“ die gemergten PRs einblenden.
7. **#archiv** · Vorher über die Startseite einen Stand ohne laufende Aufträge abschließen. Im Archiv öffnen und reaktivieren.

Die Hashes setzen die Einstiegssicht. Für einen frischen Beispieldatensatz neu laden. Mit `#liste&last` zwölf weitere PRs anzeigen, mit `#liste&offline` die GitHub-Verbindung unterbrechen. `&panel` öffnet die Werkbank.

## Priorität ausprobieren

In `#liste` den Griff links von #52 über #41 ziehen. Im Filter „Review“ die beiden Ränge tauschen und wieder „Alle“ wählen. Nur sichtbare Plätze wechseln. Im Board innerhalb derselben Stufe ziehen. Alternativ den Griff anklicken oder mit Alt und Pfeil hoch oder runter verschieben. `#liste&last` enthält 16 PRs. Im Clickdummy bleibt die Reihenfolge bis zum Neuladen im Speicher.

## Bedienprüfung

Im Kopf ändert „Stufe“ den Ablauf. Die Reiter ändern nur die Ansicht. Bei schmalem Fenster öffnet das Menü die Projektleiste. Im geführten Review fokussiert der Einstieg das Ergebnis. Mit Tab und Enter lässt sich der Weg bis zur Merge-Vorschau prüfen. Verlaufseinträge zeigen die ursprüngliche Session als Leseansicht.

[Vorher und nachher](../../research/arbeitsstand/review.md)

## Umfang

Die Werkbank stellt App-Stile, RibbonButton, AppIcon und das Prototyp-Panel bereit. Der deutsche Entwurf verwendet erfundene Daten im Speicher. Beim Neuladen gehen Änderungen verloren. Die Kurzfassung des Prompts dient als Titel. Es laufen keine echten Agenten, Git-, GitHub- oder CI-Aktionen.

Der CSV-Fall zeigt einen Produktprüfschritt. Weitere Review-Perspektiven, echte Konflikte und Wiederherstellung, vollständige Filter, Personenübergaben, Budgetsteuerung und Inspect-Modus bleiben im [Zielbild](../../specs/entscheidungen.md). Die Browserprüfung ersetzt keine visuelle Abnahme.
