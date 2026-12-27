---
stage: verify
---

# 02: Lokalen MCP-Server an Claude anbinden

**What to build:** Registriere den stdio-Server in der isolierten Testumgebung mit einem Fake für den Controller. Prüfe Start und Initialisierung im nativen Claude-Adapter gemeinsam. Fremde Server bleiben gesperrt.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Q6, Q22, Q71, Q75, Q81](../specs/entscheidungen.md) · [Auftrag 02](../specs/uebergabe.md#auftrag-02) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

Testgrenze: Prüfe den Start gegen src/main/adapters/claude-native/request.ts und activities.ts mit protokollierten Testnachrichten. Kein echter Account.

## Abnahmekriterien

- [x] Acht Kernwerkzeuge sind über stdio auffindbar und mit einem Test-Controller aufrufbar. Fremde Principals werden abgewiesen.
- [x] Explizite Aktivierung in der Testumgebung erhält Studio, Inbox und Benutzerkonfiguration. Deaktivierte Umgebungen starten keinen Server.
- [x] Ein Abbruch beendet den Warteaufruf ohne Ablehnung oder zweite Sessioninstanz.
- [x] Im Test für claude-native stimmen leere oder erlaubte Serverliste und Werkzeugprüfung überein. Unerwartete Server bleiben verboten. Bei nicht unterstützter Laufzeit gibt es keine stillschweigende Erweiterung des Profils.
- [x] Die Schnittstelle zwischen stdio und Hauptprozess ist durch Tests mit derselben Nachrichtenform für Fake und echten Controller belegt. Ein fremder Lauf kann mit einer bekannten interactionId weder lesen noch antworten.

## Comments

- 2026-12-17: Vom Nutzer zur Umsetzung freigegeben (implement-feature, Lauf bis zur manuellen Prüfung 05). Branch feature/agent-driven-interactions, Ziel: PR-Branch codex/agent-driven-interactions.
- 2026-12-17: Gebaut in Welle 2, Prüfung am Ende. Commits 2c28962ef, 7db559368, e80f46437, 4362864d3. Noch nicht im Kompositionswurzel verdrahtet (folgt mit 04). Umgebung = Arbeitsordner des Laufs, Principal `claude`. In gepackten Builds bleibt die Fähigkeit aus (kein Serverbefehl ohne `runAsNode`). Ungeprüft gegen echtes CLI (für 05): Servername mit Bindestrich, `mcp_servers`-Form im Init, Wirkung von `--restricted`/`--safe-mode`/`--tools` auf MCP-Werkzeuge, ob `can_use_tool` trotz `--allowedTools` kommt.

**2026-12-18, Übergabe (implement-feature):** Kriterien abgehakt, Ticket in der Prüfspalte. Nach den Wellen eine Gesamtreview (Spezifikation, Zusammenspiel, Standards) und eine gebündelte Fix-Runde über alle Funde (P0 bis P2), danach Vereinfachung und Abgleich mit dem Clickdummy (Kopf, Adressat, Vorschau, Strg+Enter, Zählung nur wartender Fragen). Endstand auf `feature/agent-driven-interactions`: `npm run check` grün (15607 Tests), `quality:change --base a7466cfaa` ohne Fund, E2E (fake, parallel) grün bis auf fünf Zwischenablage-Fälle (die Zwischenablage des Rechners war gesperrt, `Get-Clipboard` scheiterte ebenfalls; im Lauf davor grün) und `dateien-loeschen` (unter Last, einzeln grün). Von Hand zu prüfen: die reale Prüfung mit Claude in 05; Strg+Enter wirkt nur mit Fokus im Rahmen, nicht in der Gastseite.

**2026-12-18, Nachtrag zur Übergabe:** Auf Wunsch des Nutzers ist „Entscheidungen“ jetzt eine Kern-Erweiterung `interactions` wie die Inbox (abschaltbar ohne Neustart; aus: kein MCP-Server für Läufe, verbundene Sessions abgewiesen, keine Seite, gespeicherte Fragen bleiben). Abschalten fragt wie die Inbox nach, solange eine Session verbunden ist, beim Beenden der App nicht doppelt. `origin/main` zweimal hineingeführt (inkl. Startschalter für MCP-Server: der Interaktionsserver läuft damit auch in gepackten Builds). Endstand: `npm run check` grün bis auf Zeitüberschreitungen unter Last in Tests aus `main` (einzeln grün), `quality` und `quality:change` ohne Fund, E2E fake grün (Lastfälle einzeln grün), E2E real 32/32 zweimal in Folge (zwei Fälle in `real/start` hier behoben, scheiterten auch auf `main`). Offen: Unter Windows endet die App mit laufender Session manchmal nicht binnen 15 s (auch auf `main`).
