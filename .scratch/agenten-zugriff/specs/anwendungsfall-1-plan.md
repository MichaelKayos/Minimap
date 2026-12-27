# Umsetzungsplan: Anwendungsfall 1 „Sehen, was der Mensch sieht“

Stand: 2026-12-20 · nach dem Grilling (Q1–Q17, M1–M11, [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md)) · Entwurf: [agenten-api.md](agenten-api.md#anwendungsfall-1-sehen-was-der-mensch-sieht)

## Ziel und Abnahme des Ganzen

Am Ende kann:

- **ein fremder Agent** (Claude Code im eigenen Terminal, Codex) mit einem benannten Client-Token über MCP und über die CLI die Ansicht lesen. Nach einer Freigabe bekommt er auch einen Blick als Bild;
- **ein eigener Agent** in einer Session, die Minimap startet, dasselbe mit dem Token je Session, die Ansicht ohne Rückfrage;
- **der Nutzer** jederzeit sehen, wer sieht, und es beenden.

Nichts davon schreibt in eine Session. Kein Blick wird gespeichert.

**Journey (E2E):** im bestehenden Job `tests/e2e/jobs/05-agenten-kontext-geben/` („Agenten Kontext geben“) als neuer Use Case nach [docs/e2e-teststrategie.md](../../../docs/e2e-teststrategie.md) und [docs/howto/e2e-journey.md](../../../docs/howto/e2e-journey.md):

1. Ordner öffnen, Datei öffnen.
2. Ein Fake-Client mit benanntem Client-Token fragt `view_show` und bekommt `access-pending`, weil Fremde immer fragen (Q2).
3. Der Nutzer erteilt „Sehen“ für 15 Minuten; das schließt „Ansicht“ ein.
4. `view_show` liefert Datei und Zeile, `view_capture` ein Bild.
5. Der Nutzer beendet den Zugriff.
6. `view_capture` ergibt `access-revoked`.

## Wellen

| Welle | Tickets | Was entsteht | Parallel |
| --- | --- | --- | --- |
| 0 | [03](../issues/03-spike-aufnahme-des-fensters.md) Spike Aufnahme, [04](../issues/04-clickdummy-zugriff.md) Clickdummy | Messwerte für den Blick; abgenommene Oberfläche des Zugriffs | beide; 04 braucht die Abnahme des Nutzers |
| 1 | [05](../issues/05-ansicht-im-hauptprozess.md) Ansicht im Hauptprozess, [06](../issues/06-bilder-und-annotationen-am-port.md) Bilder und Annotationen am Port, [07](../issues/07-zugriff-je-identitaet.md) Zugriff (Kern) | Stand der Ansicht je Fenster; MCP mit Bild; `accessFor` mit Register | alle drei, getrennte Dateien |
| 2 | [14](../issues/14-katalog-und-mcp-gesicht.md) Katalog und MCP-Server `minimap`, [15](../issues/15-aufrufer-und-token-je-session.md) Aufrufer und Tokens | Tor, Register der Handler, Server; Token je Session, Client-Tokens | 14 und 15 parallel; beide brauchen 07 |
| 3 | [08](../issues/08-server-app-ansicht.md) `view.windows`, `view.show`, [17](../issues/17-oberflaeche-des-zugriffs.md) Oberfläche des Zugriffs | erste Operationen; Anfrage, Statusleiste, Liste | parallel; 17 braucht 04 |
| 4 | [09](../issues/09-werkzeug-blick.md) `view.capture`, [16](../issues/16-cli-gesicht-und-lokale-tuer.md) CLI und lokale Tür | Blick; `minimap view …` | parallel; 09 braucht 03 |
| 5 | [11](../issues/11-native-sessions-blick-und-werkzeuge.md) native Sessions, Journey in Job 05 | API in eigenen Sessions, Bildverweis im Composer; Ende-zu-Ende | danach Prüfung des Ganzen |

Danach kommen, nicht Teil dieses Plans:

- [agents-actors-and-personas/70](../../agents-actors-and-personas/issues/70-spike-takt-und-nachspielen.md) (Spike Takt)
- [71](../../agents-actors-and-personas/issues/71-mitgelieferter-agent.md) (der Agent „Minimap“; braucht 05, 07, 14, 15)
- [12](../issues/12-einrichtung-minimap-app.md) (Einrichtung in Projektdateien)
- [10](../issues/10-werkzeuge-steuern.md) (Anwendungsfall 2)
- [13](../issues/13-skydive-lesbarkeit.md) (Skydive, braucht den Nutzer)

## Wo es im Code ansetzt

| Ticket | Ort | Muster |
| --- | --- | --- |
| 05 | Oberfläche: `src/renderer/src/stores/page-context.ts` meldet; Vertrag: neue Nachricht in `src/shared/contract/` (Rezept [anfrage-oder-ereignis.md](../../../docs/howto/anfrage-oder-ereignis.md)); Hauptprozess: Stand je Fensterverbindung, Sichtbarkeit aus `AppWindow` (`src/main/ports/app-windows.ts`: `focused()`, `on('focus')`, sichtbar/minimiert) und `WindowRegistry.focusedPage()`; `whichWindow` rein in `src/shared/agent-api/` | Bereich der Verbindung endet mit dem Fenster (GLOSSARY „Bereich einer Verbindung“) |
| 06 | `src/main/ports/mcp-endpoint.ts` (`McpToolReply`, `McpToolDescriptor`), `src/main/adapters/mcp-http/http-host.ts`, `src/shared/mcp/stdio-server.ts` | Konformitätstest gegen SDK-Client |
| 07 | rein `src/shared/agent-api/access.ts`; Register `src/main/agent-api/access-register.ts`; Einstellung nach [gespeicherte-einstellung.md](../../../docs/howto/gespeicherte-einstellung.md); Ereignisse über `EventSink` (`src/main/ports/event-sink.ts`, Katalog `src/shared/contract/events/`) | Fälle in `fixtures/agenten-zugriff/` wie `fixtures/session-access/` |
| 14 | `src/shared/agent-api/` (Katalog, `defineOperation`, `AGENT_API_VERSION`); `src/main/agent-api/` (Tor, Register); Server über `McpToolServer`, Pfad in `src/shared/mcp/endpoint.ts` (`MCP_SERVER_NAMES`); Zusammenbau in `src/main/app/` neben `mcp-endpoint-parts.ts`; fallow-Zonen in `.fallowrc.jsonc` | Vorbild `src/main/adapters/extension-tools/toolset.ts` |
| 15 | Umgebung der Sessions: `withEnvironment` in `src/main/mcp-endpoint/` (setzt heute `MINIMAP_MCP_*`), native Startoptionen in `src/main/adapters/claude-native/request.ts` und `src/main/adapters/codex/`; Client-Tokens unter den Nutzerdaten wie `token-file.ts` | Token-Muster des Studios (`src/main/adapters/studio-tool/host.ts`) |
| 08 | Handler in `src/main/agent-api/view/`; Projektion `ViewSnapshot → text` geteilt mit `pageQuote` (`src/renderer/src/sessions/page-context.ts` zieht nach `src/shared/`) | eine Projektion für Composer und API |
| 17 | Statusleiste und Anfrage in `src/renderer/src/components/`, Einstellungen in der Gruppe „MCP-Server“ | Clickdummy 04; Rezept [dialog.md](../../../docs/howto/dialog.md) nur, falls ein Dialog nötig ist |
| 09 | Port für die Aufnahme (`src/main/ports/`), Adapter `src/main/adapters/electron/` mit `capturePage`, Frist wie `browser-guest.ts:341` | Rezept [port-mit-adapter.md](../../../docs/howto/port-mit-adapter.md) |
| 16 | Programm wie `build:inbox` (`scripts/package/inbox-bundle.mjs`, `inbox-sea.mjs`); Tür als Adapter mit Rahmen wie `src/shared/contract/frames.ts`, aber eigene Fassung; Nachtrag zu ADR 0024 | Konformitätssuite der Tür |
| 11 | `src/renderer/src/sessions/native-references.ts` (Bildverweis), `src/main/adapters/claude-native/request.ts` (`--mcp-config` mit `minimap`) | Studio-Muster für `--mcp-config` |

## Vor dem Start

- **Abschluss der Vorbereitung:** 01 (Grilling) und 02 (ADR) stehen in der Prüfspalte. Erst wenn der Nutzer beide abnimmt und schließt, sind die Bau-Tickets frei.
- **Spike 03** braucht Windows, macOS und Linux. **Clickdummy 04** braucht die Abnahme des Nutzers. Beide stehen auf `ready-for-human`.
- **Abhängigkeiten installieren:** Im Worktree dieses Entwurfs fehlte `node_modules`, darum scheiterte `npm run check` gleich am ersten Schritt (siehe Kommentare in 01 und 02). Vor dem Bau: `npm install` im Worktree der Umsetzung. Unter Windows eine Junction auf `node_modules` vor `git worktree remove` erst mit `rmdir` lösen.

## Regeln für die Umsetzung

- **Prüfung je Ticket:**
  - die schnelle Schleife (`npm run check:fast`, `node tests/e2e/run.mjs --affected`, `npm run quality:change`);
  - danach Push in einen Draft-PR, und der grüne CI-Lauf zählt (AGENTS.md);
  - `npm run check` lokal nur auf Wunsch.
- **UI-Tickets (17, 11):** live prüfen mit `npm run live` vor der Prüfspalte.
- **Ein Draft-PR für das ganze Inkrement:** Er verlässt den Draft-Zustand erst, wenn alle Tickets der Wellen 1–5 umgesetzt sind.
- **Gleichzeitig arbeiten:** je Welle höchstens so viele Schreiber, wie das Ressourcenbudget hergibt (AGENTS.md: etwa 2 GB und 2 Kerne je Schreiber). Die Tickets einer Welle berühren getrennte Dateien. Die Ausnahme ist der Zusammenbau in `src/main/app/`, den nur ein Schreiber je Welle anfasst.
- **Texte:** nur aus `src/shared/i18n/de/` und `en/`, keine erklärenden Hinweise.
- **Fremde Daten:** Einstellungen, Client-Tokens und Rahmen der Tür werden mit Valibot gelesen. `isRecord` ist der einzige Objektschutz.

## Offene Punkte, die die Umsetzung klärt

- Spike 03: Sind Studio-Gäste im Bild (Q12)? Wie verhält sich Linux?
- Ob Claude Code und Codex Bildinhalte in Werkzeugantworten anzeigen; gemessen in 09.
- Ob Codex `readOnlyHint` als „read-only“ liest; gemessen in 08.
