# Research Kern und Client: PR #49, Rex, herdr

Stand 15. Dezember 2026. Grundlage für [ADR 0024](../../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) und den Plan [Kern und Client](../../specs/kern-und-client.md). Rex und herdr wurden aus ihren öffentlichen Seiten, Dokus und (bei herdr) dem Quelltext gelesen; was dort nicht stand, ist als **unbelegt** markiert. Seiten Dritter sind als solche genannt.

## PR #49: Erweiterungen (Plugin-Architektur)

Quelle: `gh pr view 49`, `gh pr diff 49` (Branch `minimap/session-5704`, offen, nur Dokumente, 19 Dateien).

- **Was er tut:** Bereich `.scratch/erweiterungen/` mit 28 Entscheidungen aus dem Grilling vom 13. Dezember 2026, technischer Plan `specs/architektur.md`, ADR 0021 „Eine Plugin-API für Kern und Nutzer“, Tickets 02–13, Glossar (*Erweiterung*, *Kern-Erweiterung*, *Erweiterungs-Host*).
- **Was er an der Architektur berührt:** Vertrag (`contract/index.ts` wird aus einer Liste abgeleitet, Bereich `ext.<id>.*`), Routen (`routes/all.ts` und `compose.ts` als Sammelstellen fallen weg), Seiten, Befehle, Einstellungen, Katalog, fallow-Zonen je Erweiterung; ein Kind-`Scope` je Erweiterung.
- **Was er von einer Aufteilung in Kern und Client braucht:**
  - einen **zweiten Prozess als Client**: den Erweiterungs-Host (`utilityProcess`, Q12) für die Haupt-Teile der Nutzer-Erweiterungen;
  - einen **Vertrag über MessagePort**, mit denselben Valibot-Schemas auf beiden Seiten geprüft (Q20, erweiterungen/12);
  - **Absturz und Neustart** des Hosts, ohne dass das Fenster leidet (Q23);
  - eine **Grenze der Rechte**: API v1 ohne PTY, ohne Terminal-Schreiben (Q6, Q21).
- **Was er nicht braucht:** mehrere Clients je Session, Fernzugriff, Sessions über das Beenden der App hinaus, einen Kern ohne Electron.
- **Folgerung:** Schritt 1 (Verbindung statt Fenster) und ein MessagePort-Transport genügen. Socket, eigener Kern-Prozess und Daemon sind für PR #49 nicht nötig.

Weitere Treiber im Repository: [the-minimap-cli](../../../the-minimap-cli/spec.md) („die App selber muss dazu nicht laufen“, Agenten sollen mit der App arbeiten; noch kein Grilling), [autopilot-ohne-fenster/01](../../../autopilot-ohne-fenster/issues/01-autopilot-ohne-fenster.md) (Autopilot ohne Fenster; geht im Hauptprozess), [Tauri-Bereitschaft](../../specs/tauri-readiness.md) (Bytes statt Text für Terminals verworfen).

## Rex (Superlogical)

Quellen: https://www.superlogical.com/rex, Doku https://www.superlogical.com/rex/docs/ (alles in einer Datei: https://www.superlogical.com/rex/docs/llms-full.txt), API https://www.superlogical.com/rex/docs/reference/api.md, Fernzugriff https://www.superlogical.com/rex/docs/linux/remote-access.md, Wiederherstellen https://www.superlogical.com/rex/docs/features/session-restore.md, Datenschutz https://www.superlogical.com/rex/docs/security/privacy.md; Dritte: https://flaviocopes.com/rex/. Kein Quelltext gefunden (offen oder nicht: unbelegt).

- **Prozesse:** Ein *Rex Server* hält allen Zustand („Every piece of state in Rex lives on a Rex Server, not in the app window“). Die Mac-App startet ihn lokal; Server-Builds für Linux, FreeBSD, Windows. In Go geschrieben (Doku `security/post-quantum.md`); Terminal-Emulation auf libghostty (wo sie läuft: unbelegt). Der Server läuft weiter ohne App.
- **Transport:** lokal Unix-Socket bzw. Named Pipe nur für den Besitzer. Steuer-API als JSON-Anfragen mit Namensräumen (`session.attach`, `session.bootstrap`, `data.connect`). Datenebene: `data.connect` gibt ein einmaliges, ablaufendes Ticket, damit öffnet der Client einen WebSocket `/api/data`, schickt es im HELLO und nennt ein Unterprotokoll (`rex.data.terminal.v1`). Rahmenformat: unbelegt.
- **Besitz:** Der Server startet und besitzt Shells, Prozesse, Tabs, Layouts. Nach einem Neustart des Servers kommen nur Layout und Ordner zurück; Programme starten neu über ein eigenes Protokoll (OSC 7577) und nur mit Vertrauensregel.
- **Wiederverbinden:** `session.attach` liefert eine Sicht (Struktur, nicht Inhalt) und danach jedes Ereignis mit höherem `seq`. Fällt ein Client mehr als 8 MiB zurück, schließt der Server die Verbindung, statt Ereignisse auszulassen. Ob Verlauf roh oder als Bildschirmzustand kommt: unbelegt.
- **Auth:** Vertrauen nach Weg der Verbindung (lokaler Socket, SSH, Tailscale-Identität); ein offener HTTP-Listener nur mit `--allow-anonymous`. Heikle Methoden nur über den lokalen Socket. Dateien `0600`, Ordner `0700`.
- **Mehrere Clients:** ja, jeder mit eigener ID. Größe eines Blocks folgt seinem Besitzer (`session.own_block`, `take` oder `request`); Besitz gibt sonst keine Rechte.
- **Sonst:** CLI und Lua leiten sich aus der Server-API ab; Integration in Claude Code u. a. über Hooks.

## herdr

Quellen: Repository https://github.com/herdrdev/herdr (Rust, Apache-2.0; früher `ogulcancelik/herdr`), Doku https://herdr.dev/docs/, Socket-API `docs/next/website/src/content/docs/socket-api.mdx`, Persistenz `…/persistence-remote.mdx`, Sitzungsstand `…/session-state.mdx`; Code: `src/server/headless.rs`, `src/server/socket_paths.rs`, `src/protocol/wire.rs`, `src/server/render_stream.rs`, `src/terminal/runtime.rs`.

- **Prozesse:** ein Binary; ein Server im Hintergrund, die TUI ist ein dünner Client („server-owned runtime protocol with the TUI as one client“, `AGENTS.md`). `herdr server` läuft ohne Oberfläche, überlebt das Trennen des Clients und ignoriert SIGHUP „like tmux“.
- **Transport:** zwei lokale Sockets je Sitzung. Öffentlich `herdr.sock`: JSON je Zeile mit `id`/`method`/`params`, dazu lange Ströme `events.subscribe`; JSON-Schema veröffentlicht; CLI darüber. Privat `herdr-client.sock`: Längenpräfix (u32 LE) plus bincode, Rahmen höchstens 2 MB, `PROTOCOL_VERSION = 22`, Handshake `TerminalHello`.
- **Besitz:** Der Server startet und besitzt jede PTY; Panes laufen nach dem Trennen weiter, bis `herdr server stop`.
- **Wiederverbinden:** Der Server hält den Bildschirm in einem eigenen Terminal-Emulator (libghostty-vt) und schickt beim Anhängen den ganzen Bildschirm, danach Differenzen. Also Bildschirmzustand, kein Rohpuffer. Verlauf über einen Neustart nur experimentell (`pane_history`).
- **Auth:** keine Tokens; Schutz über die Rechte der Socket-Dateien (`0600`) bzw. Sicherheitsbeschreiber der Named Pipe. Fernzugriff nur über SSH. Kein TCP-Listener gefunden (unbelegt, dass es keinen gibt).
- **Mehrere Clients:** ja. Ein Vordergrund-Client bestimmt die Größe; je Terminal genau ein schreibender Besitzer (`--takeover` ersetzt ihn), beliebig viele lesende Beobachter.
- **Sonst:** Integration in Claude Code über Hook-Skripte und Änderung der Einstellungen von Claude (`src/integration/claude_settings.rs`); Erkennung des Zustands über den Bildschirm; Plugins mit Marktplatz.

## Vergleich mit Minimap

| Frage | Rex | herdr | Minimap heute |
|---|---|---|---|
| Wer besitzt die Agent-Sessions? | Rex Server | herdr-Server | Claude Code (Hintergrunddienst, `claude --bg`/`attach`) |
| Wer besitzt die PTYs? | Server | Server | Hauptprozess, je Fenster-Bereich |
| Überdauert das Schließen der Oberfläche | ja | ja | Sessions ja (Claude Code), Shells nur das Neuladen |
| Transport | lokaler Socket/Pipe, JSON + WebSocket mit Ticket | lokaler Socket/Pipe, JSON-Zeilen + bincode | IPC von Electron, Vertrag mit Valibot |
| Bildschirm beim Wiederverbinden | unbelegt | Emulator im Server, ganzer Bildschirm + Differenz | `claude attach` zeichnet neu; Shells: Rohpuffer |
| Auth | Weg der Verbindung, Dateirechte | Dateirechte `0600` | „ist ein Fenster der App“ |
| Mehrere Clients | ja, Besitz je Block | ja, ein Schreiber, viele Beobachter | ein Fenster je Session (`nextAccess`) |
| Haltung zu Claude Code | Hooks | Hooks, ändert Einstellungen | keine Hooks, keine Änderung (PRODUCT.md) |

## Was sich zu übernehmen lohnt

- **Handshake mit Version und Ticket** (Rex HELLO mit einmaligem Ticket, herdr `PROTOCOL_VERSION`): übernommen als `hello`/`welcome` mit `protocol` und `build` (ADR 0024).
- **Lieber trennen als Ereignisse auslassen** (Rex, 8 MiB): Für einen späteren Socket schließt der Kern eine Verbindung, die zu weit zurückliegt; der Client verbindet neu und liest den Stand.
- **Ein schreibender Besitzer, viele Beobachter** (herdr): passt zu „nie zwei Prozesse in eine Session“; falls je mehrere Clients eine Session zeigen, dann nur so, und entschieden in `nextAccess`.
- **Schutz über Dateirechte des Sockets plus nur lokal; Fernzugriff nur über SSH** (beide): übernommen; Minimap legt zusätzlich ein Token dazu, weil ein Socket unter den App-Daten auch Prozesse desselben Nutzers erreicht, etwa Agenten in Sessions.
- **Heikle Methoden nur auf dem lokalen Weg** (Rex 403 über TCP): als `clients` im Vertrag.
- **Öffentliche API als Schema, CLI darüber** (beide): Minimap hat das Schema schon (Vertrag); die CLI kann es nutzen, wenn ihr Grilling einen Live-Zugriff will.

Nicht übernommen: Server, der PTYs und Sessions über die App hinaus besitzt (Claude Code tut das schon); Hooks oder Änderungen an Claude Code; Emulator im Kern (erst bei Bedarf, siehe ADR 0024 „Verworfen“).
