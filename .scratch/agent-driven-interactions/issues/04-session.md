---
stage: verify
---
# 04: Erste Seite im vertrauenswürdigen App-Rahmen beantworten

**What to build:** Verbinde einen lokalen Custom-Gast, den v1-Controller und die Outbox für eine einzelne Auswahl im App-Rahmen. Verwende den Test-Provider aus 02.

**Type:** task

**Blocked by:** 02, 03, 06

**Status:** ready-for-agent

Plan: [Q7, Q23–26, Q38, Q53–54, Q81](../specs/entscheidungen.md) · [Auftrag 04](../specs/uebergabe.md#auftrag-04) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

Testgrenze: Verwende den stabilen Port aus 02, den Gast aus 03 und das lokale Repository aus 06. Die Übersicht und der native Composer folgen separat.

## Abnahmekriterien

- [x] Ein minimales SDK meldet Auswahl und Anfrage. Der App-Rahmen zeigt Herkunft und Antwortvorschau und bestätigt ausschließlich die aktive Fassung.
- [x] Eine Auswahl bleibt lokal. Versand, Ablehnung und eigene Antwort liefern unterscheidbare Ereignisse. Doppelklick sendet nur einmal.
- [x] Bei fehlender Zustellung bleibt die gespeicherte Antwort sichtbar. Das Statuswort bleibt zugänglich.
- [x] Der Hauptprozess verbindet die Zustandsübergänge aus 01 mit Port 02 und Speicher 06. Ein Integrationstest startet eine Custom-Frage und prüft das zugehörige strukturierte Tool-Ergebnis einschließlich Bestätigung. Nicht implementierte Zwecke bleiben aus der Fähigkeitsliste ausgeschlossen.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 4 (cae5fc828, a553c2703, a3e8462cc, 25480ae40, ce5ed4192, 5e58d2b01; Merge 1ffca187a), Prüfung am Ende. Rahmen als Hauptbereichsseite „Entscheidungen“, erreichbar über einen stillen Knopf in der Übersicht, solange Fragen offen sind. Abweichungen: requestKey-Buch nur im Speicher (nach Neustart neue Interaktion); nach Neustart erscheinen Fragen aus Unterordnern erst beim nächsten Aufruf der Session; Request-Vorschläge, Inline-HTML (12) und Ablauf noch nicht behandelt; kein E2E, weil die Fake-Stufe Interaktionen ohne Einstellungsoberfläche (10) nicht einschalten kann.
- 2026-12-18: Korrektur zum Eintrag vom 17. Dezember: Das requestKey-Buch liegt nicht mehr nur im Speicher. Die gemerkten Schlüssel stehen an ihrer Interaktion (`requestKeys`) im Interaktionsspeicher (06); nach einem Neustart ergibt derselbe Schlüssel mit denselben Nutzdaten dieselbe Interaktion (`tests/unit/main/interaction-mcp/request-keys-restart.test.ts`). Sie enden mit ihrer Interaktion, wenn der Speicher sie nach 30 Tagen als erledigt weglässt (`RETENTION_MS`). Fragen aus Unterordnern ordnet der Start des Laufs der Umgebung zu (`environmentOfRun`); das Fenster zeigt nur Fragen derselben Umgebung, nie die einer verschachtelten.

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
