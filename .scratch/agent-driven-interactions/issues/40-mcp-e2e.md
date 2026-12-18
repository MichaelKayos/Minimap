---
stage: verify
---
# 40: Transport und Antwort mit zwei Fakes prüfen

**What to build:** Automatisiere den Durchstich mit zwei isolierten Test-Sessions über die echte lokale Werkzeugstrecke und einen simulierten Provider.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [Q77, Q81](../specs/entscheidungen.md) · [Auftrag 40](../specs/uebergabe.md#auftrag-40) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Zwei gleichnamige Fragen treffen in getrennten Sessions ein. Antworten in umgekehrter Reihenfolge erreichen nur ihren Absender.
- [x] Abbruch einer Session, Wiederholung und verspätete Antwort verändern die zweite Session nicht.
- [x] Test und Aufruf sind dokumentiert und laufen ohne Nutzerkonto. Die reale Prüfung bleibt in 05.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 5 (7840eee02, 6cb95cb10; Merge 813ccbdee), Prüfung am Ende. Test `tests/unit/main/app/interactions-parts.two-sessions.test.ts` (node-io): echte Komposition, echter MCP-Kindprozess über stdio, Pipe und Token; simuliert sind der Provider (SDK-Client statt `claude`), der Bau (Vite statt electron-vite, Node statt Electron als Node) und der Gast. Kein Produktionsfehler gefunden. Aufruf in `docs/electron-testing.md`.

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
