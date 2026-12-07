# 07: Dateien aus dem Explorer am Ticket referenzieren

**Früher:** `ai-workflow/07`

**What to build:** Eine Datei aus dem Explorer kann auf das offene Ticket gezogen werden. Die Ticket-Details bieten außerdem eine Dateiauswahl und eine Liste der Referenzen. Siehe [Clickdummy](../prototype/ai-workflow/clickdummy.html).

**Blocked by:** 03, 06

**Status:** resolved

## Abnahmekriterien

- [x] Der Explorer bleibt beim geöffneten Ticket bedienbar und das Ticket zeigt während des Ziehens sein Ablageziel. Dateiauswahl funktioniert auch per Tastatur.
- [x] Referenzen werden als relative Pfade in `references` gespeichert. Mehrfaches Hinzufügen erzeugt nur einen Eintrag. Pfade außerhalb der Umgebung werden abgewiesen.
- [x] Eine Referenz lässt sich in der Dateivorschau öffnen oder aus dem Ticket entfernen. Fehlende Dateien werden erkennbar angezeigt.
- [x] Die bestehenden Ziehziele für Terminal und geteilte Ansicht bleiben benutzbar.

## Comments

- Statt eines Systemdialogs nutzt die Dateiauswahl die Dateisuche der App (`FileSearch`). Sie ist per Tastatur bedienbar (E2E). Dazu kommt ein Feld für einen Pfad.
- Die bestehenden Ziehziele sind mit den E2E-Fällen „fügt den Pfad ins Terminal im Vollbild ein“ und „teilt beim Ziehen an den Rand“ einzeln geprüft. Im Gesamtlauf bricht die Stufe `fake` unter Linux schon vorher ab, auch auf `main` (Feinschliff 19).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
