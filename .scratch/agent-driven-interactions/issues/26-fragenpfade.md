---
stage: verify
---

# 26: Fragepfade und lokale Entwürfe berechnen

**What to build:** Berechne aktive Fragen und abhängige Entwürfe als reine Funktionen über stabile IDs und lokale Checkpoints.

**Type:** task

**Blocked by:** 01, 06

**Status:** ready-for-agent

Plan: [Q20, Q33, E1, Q81](../specs/entscheidungen.md) · [Auftrag 26](../specs/uebergabe.md#auftrag-26) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Bedingungen nutzen stabile IDs. Tests decken mehrere Ebenen, fehlende Ziele, Zyklen und eine leere aktive Menge ab.
- [x] Inaktive Antworten bleiben im lokalen Zweig. Sie beeinflussen keine Validierung, Vorschau, Bewertung oder Übermittlung.
- [x] Nach Wiederaufnahme oder Rückwechsel sind veraltete Antworten markiert. Geänderte Voraussetzungen erfordern erneute Bestätigung.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 3, Prüfung am Ende. Commits 73c45a0ed, 1cdc4ae2b, 5f231bc4e (`question-model.ts`, `paths.ts`, optionales Feld `basis` im Checkpoint). Für Aufrufer: `submittableAnswers` prüft `complete` nicht selbst; Freitext auf einer Pflichtfrage zählt für den Abschluss als beantwortet, der Ereignistyp (`custom_answer`) entscheidet der Aufrufer; ein Zyklus wird an einem Mitglied gemeldet.

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
