---
description: "Woran erkennt die App den Status eines Subagents (läuft, fertig, unbekannt), und woher kommt sein Anzeigename?"
---

# 08: Woran erkennt die App den Status eines Subagents?

**Früher:** `session-app/15`

Map: [Session-App (Minimap)](../specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Kachel, Vollbild und Leseansicht zeigen die Subagents mit ihrem Status als Wort ([Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md), [Benachrichtigungen](05-benachrichtigungen.md)). [Technik festlegen](../../architecture/issues/01-technik-festlegen.md) legt aber nur fest, woher die **Anzahl** der Subagents kommt (JSONL), nicht ihr Status. Hooks sind ausgeschlossen. Gefunden beim [Spezifikation zusammensetzen](06-spezifikation-zusammensetzen.md).

Zu prüfen:
- Liefert `claude agents --json` Subagents mit eigenem Status?
- Lässt sich aus `<session-id>/subagents/agent-*.jsonl` und `.meta.json` ablesen, ob ein Subagent noch läuft oder fertig ist (letzte Zeile, Ergebnis-Eintrag im Eltern-Transkript)?
- Welche Status-Wörter sind damit überhaupt unterscheidbar (z. B. nur *läuft* / *fertig*)?
- Woher kommt der angezeigte Name eines Subagents?

Ergebnis: in [spec.md](../specs/session-app.md) Abschnitt 3.2 eintragen und die ⚠️-Markierung entfernen.

## Answer

- `claude agents --json` listet **keine** Subagents, nur eine Zeile pro Session (dokumentiert). Auch „wartet auf Freigabe“ gibt es dort nur für die ganze Session.
- **Läuft / fertig** steht in `agent-*.meta.json`: Fertige haben `"finished": true`, laufende haben das Feld nicht (lokal beobachtet, undokumentiert). chokidar auf `*.meta.json` reicht als Auslöser.
- Gegenprobe im Eltern-Transkript: `toolUseResult.status` (`async_launched` / `completed`) und später eine `<task-notification>` mit `<status>` `completed` / `failed` / `stopped` (Werte dokumentiert, Stelle im JSONL nur lokal gesehen). Die letzte Zeile des Subagent-JSONL ist kein verlässliches Signal.
- Sicher unterscheidbar sind nur **läuft** und **fertig**. Dazu **unbekannt**, wenn die Eltern-Session weg ist und `finished` fehlt. `fehlgeschlagen` / `gestoppt` sind dokumentiert, aber lokal nicht geprüft.
- Anzeigename: `agentType` · `description` aus `meta.json`. Einen eigenen `name` gibt es nur, wenn Claude ihn beim Agent-Aufruf vergibt.
- [Rechercheergebnis](../research/session-app/15-subagent-status.md)
