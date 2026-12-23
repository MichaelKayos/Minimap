---
stage: verify
---

# 27: Quizaufgaben und Bewertung modellieren

**What to build:** Implementiere die versionierten Regeln für Quizaufgaben und Punkte inklusive manueller Bewertung und leerer aktiver Menge.

**Type:** task

**Blocked by:** 26

**Status:** ready-for-agent

Plan: [E2, Q81](../specs/entscheidungen.md) · [Auftrag 27](../specs/uebergabe.md#auftrag-27) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Einzelwahl, Wahr/Falsch, Mehrfachwahl, Kurztext, Zahl mit Einheit und Toleranz sowie manuell bewerteter Freitext haben Testfälle.
- [x] Exakte Menge, Teilpunkte mit Grenzen, Normalisierung, Hinweise, leere Antwort und Rundung sind reproduzierbar. Nur aktive Aufgaben zählen.
- [x] Bei ausstehender Bewertung oder leerem Nenner gibt es kein endgültiges Bestehen. Ein neuer Schlüssel überschreibt keine abgeschlossenen Versuche.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 4, Prüfung am Ende. Commits 81fbddfcf, 32af8a599 (`quiz-model.ts`, `quiz-answers.ts`, `quiz-scoring.ts`). Punkte in Hundertsteln, keine Gleitkommazahlen. Offen für spätere Tickets: Einheit von `score`/`possible` im `quiz_result`-Ereignis (29); Abbildung des Kurzformats `quiz.items` (28); Versionsbindung nur über die Nummer, ein geänderter Schlüssel unter derselben Nummer ist hier nicht erkennbar. Bewusst so: vollständig falsche Teilpunktantwort erhält `minPercent`, leere 0; kein `ß`/`SS`-Abgleich; keine Einheitenumrechnung.

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
