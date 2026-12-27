---
stage: verify
---

# 03: Custom-Seite in einem eigenen Gast ausführen

**What to build:** Prüfe BrowserHost mit einer separaten Gast-Policy und einem lokalen Testpaket. Verweigere die Ausführung, falls die Isolation nicht hergestellt werden kann.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Q1, Q30–31, Q72, Q81](../specs/entscheidungen.md) · [Auftrag 03](../specs/uebergabe.md#auftrag-03) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

Testgrenze: Nutze src/main/adapters/electron/browser-host.ts und einen eigenen Gast mit eigener Policy. Starte keine Entwicklungsseite des Nutzers.

## Abnahmekriterien

- [x] Die Eignung von BrowserHost und Gast-Policy ist mit einem Versuch dokumentiert. Ein lokales HTML-Paket mit CSS und JavaScript funktioniert offline.
- [x] Negative Tests belegen getrennte Partitionen, blockierte Navigation, Netz-, Datei-, Node- und App-Zugriffe.
- [x] Ein Prüf-Gast kann eine Auswahl simulieren, aber keine produktive Antwort erzeugen.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 2, Prüfung am Ende. Commits be342b32b, 956f90be1, dde32cdf2, 9be8fd4bc, 6354d2162, 3700b8a45. Versuch und Grenzen in `research/gast-isolation.md`. Eigene Policy und zweiter BrowserHost statt neuer Quellenart; SDK `minimap` nur mit `select` und `request`. Grenzen: Öffnen 4,6–5,7 s je Gast unter Windows, keine Rücklesung der `webPreferences` (Electron 45), Partitionen leben bis Programmende, App-Wächter kennen den zweiten Host noch nicht (04).

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
