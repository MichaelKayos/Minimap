---
stage: verify
---

# 10: Anwendungsfall 2: Dem Menschen etwas zeigen

**What to build:** Die Aktionen `open_view`, `open_file`, `open_session`, `open_ticket`, `go_back` und `highlight` mit der Stufe „Steuern“, über eine Vertragsnachricht vom Hauptprozess in die Oberfläche, wechselnd oder als Vorschlag nach E5.

**Type:** task

**Blocked by:** 04, 08, 14

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eingaben als Valibot-Schemas; `open_file` nimmt nur `EntryPath` der Umgebung, sonst `outside-scope`.
  - Prüfung: standard · Test mit Pfad außerhalb und `..` · manual
  - Beleg: `tests/unit/main/agent-api/show/show-handlers.test.ts`: absoluter Pfad, `..`, Verweis nach außen → `outside-scope` für `open_file`, `open_ticket`, `open_view` (review) und `view_highlight`, ohne dass das Fenster etwas erfährt; E2E-Journey Schritt 7.
- [x] Keine Aktion tippt, sendet, hängt an, setzt fort oder beantwortet eine Freigabe; `open_session` zeigt nur. Ein Lint- oder Vertragstest hält die Menge geschlossen.
  - Prüfung: review · Test zählt die Aktionen gegen die Liste der Spec · manual
  - Beleg: `define-operation.test.ts` (Liste der Kern-Operationen), `steering-view.node.test.ts` (Aktionen, Ansichten, jede Seite der App und der Kern-Erweiterungen eingeordnet), `agent-steering.test.ts` („ruft im Hauptprozess nichts auf, was etwas ändert“, „eine Session, die hier nicht läuft, hängt niemand ohne den Nutzer an“).
- [x] Wechsel oder Vorschlag nach E5; ein Vorschlag erscheint leise in der Oberfläche mit „Öffnen“, ohne Systemmeldung.
  - Prüfung: standard · Komponententest beider Wege · manual
  - Beleg: `tests/unit/renderer/src/stores/agent-steering.test.ts` mit echtem `OperationStack`; live in der Dev-App bei 1280 und 1030 px beide Wege.
- [x] Jede Aktion landet im Verlauf der Oberfläche wie eine des Nutzers, „Zurück“ führt zur Ansicht davor.
  - Prüfung: standard · E2E-Journey: Agent öffnet Board, Nutzer geht zurück · manual
  - Beleg: E2E-Journey „Der Agent öffnet das Board, der Nutzer geht zurück; beim Tippen kommt nur ein Vorschlag“ (`sich-vom-agenten-etwas-zeigen-lassen.e2e.mjs`).
- [x] Die Aktionen tragen `destructiveHint: false`, `readOnlyHint` fehlt. Gemessen und festgehalten, ob Codex im Modus `writes` nachfragt.
  - Prüfung: review · Live mit Codex CLI, Ergebnis mit Version im Ticket · manual
  - Beleg: `mcp-face.test.ts` und `tools/list` der Dev-App: `destructiveHint: false`, kein `readOnlyHint`. Messung mit Codex 0.175.0 am 2026-12-25: Im Modus `writes` fragt Codex unter `untrusted` nach, unter `never` scheitert der Aufruf; ohne Vorgabe und mit `approve` läuft er ohne Rückfrage (Kommentar unten).

## Comments

- 2026-12-20 (Prüfung: Spec-Review): Offen für das Steuern: Die Steuerung durch einen Agenten muss die Oberfläche des Zugriffs (Karte der Anfrage, „Vorab erteilt“) ausnehmen, sonst könnte ein Agent sich selbst Zugriff erteilen.
- 2026-12-20 (Prüfung: Messung Codex 0.175.0, Orchestrator): Werkzeuge mit `readOnlyHint: false` scheitern unter `approvalPolicy: never` („MCP tool call requires approval, but approval policy is never“). Unter `untrusted` fragt Codex mit `mcpServer/elicitation/request` (`_meta.codex_approval_kind: mcp_tool_call`); der Codex-Adapter beantwortet diese Anfrage heute nicht. Steuern braucht eine Antwort darauf oder eine Freigabe je Werkzeug in der Konfiguration (noch nicht gemessen). Messung: `.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`.
- 2026-12-24 (Umsetzung, API 1.4): Entscheidungen
  - **Namen:** `open.view`, `open.file`, `open.session`, `open.ticket`, `go.back`, `view.highlight` wie im Ticket, nicht `show.*` wie im Backlog der Spec: `show_view` neben `view_show` wäre verwechselbar. `go.back` trägt `idempotentHint: false` (neues Feld `idempotent` der Operation).
  - **Oberfläche des Zugriffs (Kommentar vom 2026-12-20):** Die Einstellungen sind kein Ziel, auch nicht über `page` oder Zurück; die Anfrage und „Vorab erteilt“ sind keine Stellen der Markierung. Der Vorschlag steht über der Karte der Anfrage und verschiebt sie nicht. Rückt eine Karte an die Stelle eines Vorschlags, nimmt „Erteilen“ 600 ms lang keinen Klick an.
  - **Vorschlag statt Wechsel (E5):** bei Fokus in Feld, Terminal oder Gast, offenem Dialog oder Menü, Ziehen, Ungespeichertem, einer startenden Session. Auch wenn der Wechsel mehr täte als zeigen: eine Session anhängen, die in diesem Fenster noch kein Terminal hat, in ein anderes Fenster gehen oder einen Auftrag beim Öffnen des Chats absenden. Der Vorschlag ersetzt den Grund `user-active`; den meldet kein Handler.
  - **Vorschlag endet:** mit „Öffnen“, „Verwerfen“, einem neueren Vorschlag oder Wechsel, wenn das Ziel schon zu sehen oder weg ist, bei Zurück mit jedem Wechsel der Ansicht, und mit dem Ende des Zugriffs.
  - **Fenster:** nur das der Umgebung (Regel wie `view_show`). Minimap holt kein Fenster nach vorn.
  - **Tastatur:** Nach einem Wechsel ohne den Nutzer nimmt 500 ms lang kein Feld und kein Terminal den Fokus, damit kein laufender Anschlag dort landet; ein Klick beendet das.
  - **Markierung:** Datei im Explorer, Zeile im Code oder Block im gelesenen Markdown, Ticketkarte und -zeile, Session in Kachel und Baum. 4 s, ohne Bewegung, ohne Rollen und Fokus; nicht im Bild → `not-visible`. Die Übersicht der Sessions als Tabelle markiert nicht.
  - **Codex im eigenen Chat:** `mcpServer/elicitation/request` für ein Werkzeug des Servers `minimap` wird in jedem Profil angenommen, wie bei Claude die Regel `mcp__minimap__*`; ob der Aufruf darf, entscheidet das Tor. Jede andere Rückfrage eines MCP-Servers wird abgelehnt, der Lauf geht weiter (bisher meldete der Adapter eine unbekannte Nachricht und wies die Anfrage mit einem Fehler ab).
- 2026-12-24 (Live-Prüfung, `npm run live`, eigenes Profil): Wechsel, Vorschlag, „Öffnen“, „Verwerfen“, Zurück und alle Markierungen außer Session und Explorer gesehen. Gefunden und behoben: Der Wächter des Studios ist immer angemeldet, dadurch kam nie ein Wechsel; ein alter Vorschlag blieb nach einem direkten Wechsel stehen. Die App hat nur ein dunkles Aussehen (`nativeTheme.themeSource = 'dark'`); hell gibt es nur als Lesethema des Markdowns, dort ist die Markierung geprüft.
- 2026-12-24 (offen: Prüfung mit echtem Programm, Codex CLI): Fragt Codex vor `open_view` nach?
  1. `codex --version` notieren. Eigene `CODEX_HOME` mit eigenem Login nehmen, nie `~/.codex`.
  2. In `.scratch/agenten-zugriff/research/codex-messung/server.mjs` ein Werkzeug `probe_navigate` ergänzen, mit `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`, ohne `readOnlyHint`; im Prompt von `drive.mjs` aufrufen lassen.
  3. `CODEX_JS=<codex.js> node drive.mjs <policy> <label> [extra]` für diese sechs Fälle: `never` und `untrusted`, je ohne Zusatz, mit `'mcp_servers.minimap.default_tools_approval_mode="writes"'` und mit `…="approve"` (so setzt es Minimap im eigenen Chat).
  4. Je Fall aus `runs/<label>`: kam `mcpServer/elicitation/request` (`serverRequests`), Status und Fehler von `probe_navigate` (`mcpCalls`). Erwartet: mit `approve` läuft es in beiden Modi ohne Rückfrage; ohne Zusatz scheitert es unter `never`.
  5. Danach in Minimap: Codex-Chat, Profil mit Freigaben, Zugriff Steuern erteilt, „Öffne das Board <feature>“ → das Board steht da, keine hängende Rückfrage. Dasselbe in einer Codex-Session im Terminal.
  6. Schritt 5 belegt auch die Zusage im eigenen Chat: Sie hängt daran, dass Codex auf `mcpServerStatus/list` während eines Turns `minimap` als `connected` mit genau unseren Werkzeugen nennt. Wird `open_view` abgelehnt, zuerst diese Antwort ansehen.
  7. Dasselbe in einem Ordner außerhalb jeder Umgebung oder mit ausgeschalteter Agenten-API und einem eigenen Server `minimap` in `.codex/config.toml`, der `probe_navigate` anbietet: Die Rückfrage wird abgelehnt, der Lauf geht weiter.
  8. Tabelle mit Version hier und in `ergebnis.md` eintragen, Kriterium 5 abhaken.
- 2026-12-25 (Nacharbeit zur Review von `256db9c39`): Wann ein Agent wechselt, ist enger gefasst; das ersetzt oben „Vorschlag statt Wechsel“, „Tastatur“ und die Zusage an Codex.
  - **Ruhe:** Zeiger (Druck, Bewegung), Rad oder Taste in den letzten 2 s oder eine gedrückte Maustaste → Vorschlag. Ebenso die Einstellungen und ein Feld, Terminal oder Rahmen mit dem Fokus, auch in einem Fenster ohne Fokus.
  - **Abstand:** Tat der Nutzer seit dem letzten Wechsel nichts, wechselt frühestens nach 5 s wieder ein Agent.
  - **Nie fragen:** Der Wechsel wird erst geplant. Ginge dabei Ungespeichertes in irgendeinem Tab, fragte eine Seite oder käme ein Terminal nach vorn, das hier nicht hängt (auch über einen Tab dahinter), bleibt alles und es steht ein Vorschlag da. `shown` heißt: Der Wechsel steht.
  - **Klick und Taste unterwegs:** Eine Geste, die in den 500 ms nach einem Wechsel im Hauptbereich beginnt, zählt nicht. Kein Feld nimmt 3 s lang von selbst die Tastatur; ein Klick beendet das, eine Taste erst nach 500 ms. Klicks in den Rahmen einer HTML-Vorschau sieht die Seite nicht, dort greift der Schutz nicht.
  - **„Öffnen“** gilt dem Ziel beim Drücken und nimmt 600 ms nach einem Austausch nichts an. „Erteilen“ ist auch gesperrt, wenn ein Hinweis darunter die Karte an die Stelle eines Vorschlags schiebt.
  - **Frist:** `view.steer` nennt `until`; danach lässt das Fenster die Aktion fallen.
  - **Codex:** Zusage nur, wenn die App diesem App Server ihren Server gab und der Thread ihn mit genau den Werkzeugen der Agenten-API meldet. Ein eigener Server `minimap` eines Projekts wird abgelehnt wie jeder andere.
  - **Folge:** Bleibt der Cursor in einem Terminal oder Chatfeld stehen, was in Minimap oft so ist, kommt immer ein Vorschlag, auch in einem Fenster im Hintergrund.
- 2026-12-25 (Messung, Schritte 1 bis 4 oben): Codex 0.175.0 mit `gpt-6-luna` unter Windows, mit dem Login des Nutzers in der CLI (von ihm freigegeben), flüchtige Threads; `config.toml` und die Zahl der Sessions blieben gleich. Tabelle auch in [ergebnis.md](../research/codex-messung/ergebnis.md).

  | `default_tools_approval_mode` | `never` | `untrusted` |
  | --- | --- | --- |
  | nicht gesetzt | läuft, keine Rückfrage | läuft, keine Rückfrage |
  | `writes` | scheitert: „MCP tool call requires approval, but approval policy is never“ | **fragt** mit `mcpServer/elicitation/request` (`codex_approval_kind: mcp_tool_call`), läuft nach der Zusage |
  | `approve` (so setzt es Minimap im eigenen Chat) | läuft, keine Rückfrage | läuft, keine Rückfrage |

  Im eigenen Chat (`approve`) ist also keine Rückfrage zu erwarten. Im Terminal setzt Minimap keinen Modus; eine Rückfrage kommt dort nur, wenn der Nutzer selbst `writes` einstellt. **Offen bleiben die Schritte 5 bis 7** in Minimap: Der Codex-Chat braucht die Anmeldung bei ChatGPT in Minimap durch den Nutzer.
- 2026-12-25 (Fehler CALM-1, behoben): In der App zählte eine Taste außerhalb eines Feldes nicht als Eingabe. Das Fenster hört dem Nutzer erst zu, wenn seine Stores folgen, also nach dem Einhängen von `EnvironmentView`; `useWindowKey` wartete dort auf ein `onMounted`, das nicht mehr kam. Ein Agent wechselte so 100 ms nach einem Tastendruck die Ansicht (`shown`), statt sie vorzuschlagen. Jetzt meldet `useWindowKey` sofort an, wenn die Komponente schon eingehängt ist, mit derselben Regel wie `useDomEvent` (`whenMounted`).
  - Beleg: `tests/unit/renderer/src/stores/agent-steering.hands.test.ts` („eine Taste außerhalb eines Feldes, 100 ms bevor der Agent wechseln will: Vorschlag“). Der Aufbau folgt jetzt wie die App über `useFollowers`; ohne die Behebung scheitern dieser Fall und „eine Taste eben“ mit `shown` statt `suggested`. Dazu `use-window-key.test.ts`: Anmelden nach dem Einhängen, Abmelden mit dem Scope, Kind vor Elternteil.
  - Der frühere Beleg zeigte die Lücke nicht: Der Aufbau des Tests rief `follow()` schon im Setup. Nicht in der laufenden App geprüft.
