---
stage: verify
---

# 01: Interaktionen und Ereignisse modellieren

**What to build:** Modelliere die Zustandsübergänge und v1-Schemas als reine Funktionen in shared. Nutze eine injizierte Uhr und deterministische IDs für die Tests.

**Type:** task

**Blocked by:**

**Status:** ready-for-agent

Plan: [Q9, Q22–27, Q37, Q81](../specs/entscheidungen.md) · [Auftrag 01](../specs/uebergabe.md#auftrag-01) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

Testgrenze: Keine IO. Versionen und IDs sind Testdaten. Kein globaler Zeitgeber.

## Abnahmekriterien

- [x] Valibot prüft v1-Umschläge, begrenzte Antwortschemata, stabile IDs und geschlossene Gründe.
- [x] Tests mit kontrollierter Uhr trennen wait-Frist, optionalen Ablauf und unbegrenzte Fragen. Zwei offene Fragen derselben Session bleiben unabhängig.
- [x] Wiederholung, konkurrierende Version und Korrektur ergeben eindeutige Ereignisse. Eigene Antwort bleibt außerhalb des Auswahlschemas.
- [x] Der Vertrag unterscheidet decision, quiz und report unabhängig von Wartemodus und Darstellung. Frühere Auswahlfragen funktionieren weiterhin. Unbekannte Zwecke werden abgelehnt.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 1, Prüfung am Ende. Commits 5adf7f47c, 57d78137f, 9a600cbff, 5e95df00c (`src/shared/interactions/`, 208 Tests, Fixtures unter `fixtures/interactions/`). Abweichungen: Schließgründe festgelegt auf `cancelled`, `superseded`, `answered_elsewhere`, `session_ended` (Spezifikation nennt nur einen „festen Katalog“); `revision` steht in der Ergebnisansicht, nicht im Ereignisumschlag (wie `vertrag.md`); `supersedes` nur bei `correction`; `expiresAt` als ISO-Zeit mit Offset; Inhalte außer `choice` noch ohne Typprüfung (Registrierung folgt mit 11/42); `update_interaction` nur mit vollständigem Inhalt, keine Teilersetzung über Abschnitts-IDs; „Hauptaktion“ nicht modelliert (Feldname offen).

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
