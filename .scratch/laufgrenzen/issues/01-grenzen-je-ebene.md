---
resolved_from: needs-triage
---

# 01: Grenzen je Ebene

**What to build:** Welche Grenzen braucht ein Lauf ohne Aufsicht, und welche davon kann Minimap auf welcher Ebene durchsetzen, ohne in Claude Code einzugreifen?

**Type:** research

**Blocked by:** agent-harness/01

**Status:** resolved

[Spec](../spec.md) · [always-on-agents](../../always-on-agents/spec.md) · [workflows/14](../../workflows/issues/14-lokale-rechte-kosten-und-geheimnisse.md) · [agents-actors-and-personas/48](../../agents-actors-and-personas/issues/48-auftragsgrenzen.md)

## Abnahmekriterien

- [x] Die Grenzen Zeit, Turns, Kosten und Kontext sind je Ebene als durchsetzbar, nur beobachtbar oder nicht möglich eingestuft, mit Quelle im Code oder im Anbietervertrag.
  - Prüfung: review · Tabelle mit Verweisen · manual
  - Beleg: manuell · Tabelle „Grenzen je Ebene“ in der Antwort unten, Quellen auf `main@b81bb1bce` und `claude --help` 2.1.353 sowie CLI-Referenz von Claude Code
- [x] Für den Autopilot ist entschieden, welche Grenzen über den Stopp hinaus gelten (Q28 ist seit 2026-12-18 für unbeaufsichtigte Läufe wieder offen), ob sie ab Werk gelten oder zuzuschalten sind, wie sie zum Ausschluss von Budgets in `kosten` stehen, und was beim Erreichen passiert. Ein Lauf darf nie still abbrechen. Status und Grund stehen als Wort da.
  - Prüfung: critical · Nutzer bestätigt das Verhalten · manual
  - Beleg: manuell · Nutzer am 2026-12-19: nur eine Zeitgrenze, ab Werk an, 120 Minuten, im Dialog änderbar; Wanduhr ab Start; gestoppt wird nur *läuft*, nie *braucht dich*; gelungener Stopp schreibt `limit-stopped` mit `limit: 'time'`; gescheiterter Stopp lässt den Lauf offen und zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund, ohne automatischen neuen Versuch; nach 3 Grenzstopps in Folge hält der Autopilot an (wie Q14); keine Turn-, Kosten- oder Kontextgrenze (Kosten höchstens später als Opt-in, wenn `kosten` verlässlich misst)
- ~~Die Autopilot-Läufe auf dem Rechner des Maintainers sind ausgewertet (nur Ergebnis, Start, Ende und Ticket, nach Freigabe durch den Nutzer; Experiment EXP-01 der Recherche): Wie viele liefen länger als eine Dauerschwelle? *Hängengeblieben* (Worktree ohne lebende Session) wird getrennt gezählt; Kosten stehen nicht in der Historie.~~
  - Entfällt (Triage vom 2026-12-20): Das Messen übernimmt das Zählprotokoll [04](04-zaehlprotokoll.md).
- [x] Die Grenzen bauen auf den vorhandenen Budgetmodellen auf (Workflow-Budget, Freigabe-Budget aus #111) statt ein viertes einzuführen. Für Terminal-Sessions ist geprüft, was nur als Stopp von außen geht (Spike: `--max-turns`, `--max-budget-usd` und Abbruch je Session-Art, Experiment EXP-09).
  - Prüfung: review · Tabelle mit Verweisen · manual
  - Beleg: manuell · Abschnitte „Vorhandene Budgetmodelle“ und „Spike EXP-09“ in der Antwort unten; keine Session gestartet
- [x] Die Abgrenzung zu `kosten` (keine Budgets) und zu den M15-Hinweisen ist geklärt.
  - Prüfung: standard · Abschnitt in der Spec · manual
  - Beleg: manuell · Nutzer am 2026-12-19 hat den Abschnitt aus der Antwort freigegeben; er steht als „Abgrenzung zu `kosten` und M15 (Laufgrenzen)“ in [spec.md](../spec.md)

- [x] Das Wort `limit-stopped` (DE „an Grenze gestoppt“, EN „stopped at limit“, Art der Grenze als Zusatz; entschieden in [03](03-laufende-zaehlen.md)) steht im Bauticket der Grenzen samt Katalogeintrag (`RUN_OUTCOMES`, Picklist, beide Kataloge).
  - Prüfung: standard · Bauticket nennt den Eintrag · manual
  - Beleg: manuell · [05 · Zeitgrenze für Autopilot-Läufe](05-zeitgrenze-fuer-autopilot-laeufe.md) nennt `RUN_OUTCOMES`, Picklist und beide Kataloge

## Comments

- 2026-12-20, Triage: geschlossen. Kriterium 3 (EXP-01) entfällt und ist durchgestrichen: Die Datei `autopilot-runs.json` gab es auf dem geprüften Rechner nicht, und das Zählprotokoll [04](04-zaehlprotokoll.md) misst die Laufdauern nach dem Bau der Zeitgrenze [05](05-zeitgrenze-fuer-autopilot-laeufe.md) fortlaufend. Alle übrigen Kriterien waren erfüllt.

### 2026-12-19 · Ebene M ist jetzt gebaut (Ollama)

Die Spalte „M · eigener Modellaufruf“ der Tabelle unten sagt „D nach Spec; auf `main` nicht eigens geprüft“. Seit [ollama-integration](../../ollama-integration/spec.md) gibt es eine gebaute Instanz ([ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)), Einzelheiten im Abschnitt „Erste gebaute Instanz auf Ebene M“ der [Spec](../spec.md#erste-gebaute-instanz-auf-ebene-m-ollama):

- **Turns:** D als Schrittgrenze, 25 Werkzeugaufrufe je Lauf, Wort „Schrittgrenze erreicht“ (G27, `src/main/adapters/ollama/run.ts:27`, `:180`).
- **Kontext:** D, der Lauf endet mit „Kontext voll“ bei Überlauf oder stiller Kürzung (G7, G33, `run.ts:240–243`).
- **Zeit:** nur Unterbrechen durch die Person (G16, `conversation.ts:209`) und eine Ruhefrist des Streams von 5 Minuten (`chat-stream.ts:21`); keine Frist je Lauf.
- **Kosten:** keine; Tokens zählen, Kosten „lokal“ (G21).

Die Entscheidungen für den Autopilot unten bleiben unberührt; Ollama läuft dort noch nicht (G29, [ollama-integration/14](../../ollama-integration/issues/14-inbox-und-autopilot.md)).

### 2026-12-19 · Entscheidungen des Nutzers

Antworten auf die Fragen oben (Nutzer, 2026-12-19):

1. **Zeitgrenze (Frage 1):** Der Autopilot bekommt **nur** eine Zeitgrenze, ab Werk an, 120 Minuten, im Dialog änderbar.
2. **Zeit (Frage 2):** Wanduhr ab Start. Gestoppt wird nur ein Lauf auf *läuft*, nie einer auf *braucht dich*. Bei Erfolg schreibt der Stopp `limit-stopped` mit `limit: 'time'`.
3. **Turns, Kosten, Kontext (Frage 3):** keine Grenze. Kosten höchstens später als Opt-in, wenn `kosten` verlässlich misst. Q28 ist damit nur für die Zeit geöffnet.
4. **Schutzschalter (Frage 4):** Nach 3 Grenzstopps in Folge hält der Autopilot an (wie Q14).
5. **Stopp scheitert (Frage 6):** Der Lauf bleibt offen, der Dialog zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund, kein automatischer neuer Versuch.
6. **Spec und Bauticket (Frage 8, 9):** Abschnitt in die Spec übernommen, Bauticket [05](05-zeitgrenze-fuer-autopilot-laeufe.md) angelegt.
7. **Farbe und Ort (Frage 5):** Nicht entschieden, nach Analogie als **Vorschlag** übernommen: *an Grenze gestoppt* in Rot wie die Fehlerwörter (Q34), die Warteschlange zeigt das Ticket unter „Hängengeblieben“ mit Grund „an Grenze gestoppt · Zeit“ (wie Q13), Verlauf und Zählung führen das Wort getrennt von *hängengeblieben*. Das Bauticket nennt es als Vorschlag, der Nutzer bestätigt oder ändert es beim Bau oder in der Review.
8. **Offen, EXP-01 (Frage 7):** Die Datei `autopilot-runs.json` gibt es auf diesem Rechner nicht, Kriterium 3 bleibt offen. Offen ist nur noch dieses Kriterium; das Ticket bleibt deshalb `needs-triage`. Es braucht den Verlauf eines anderen Rechners oder Profils (Zählskript in [research/grenzen/ergebnis.md](../research/grenzen/ergebnis.md)). Bis dahin gilt die Schwelle 60 Minuten aus 03 und die Grenze von 120 Minuten ab Werk.

### 2026-12-19 · Fragen an den Nutzer

Offen bleiben Kriterium 2 (critical), 3, 5 und 6. Zu entscheiden:

1. **Zeitgrenze für Autopilot-Läufe (Kriterium 2):** ab Werk an oder zuzuschalten? Vorschlag: ab Werk an, 120 Minuten (doppelte Dauerschwelle aus 03), im Dialog unter „Einstellungen“ änderbar oder ausschaltbar. Alternative: 60 Minuten wie die Schwelle (schneidet Läufe ab, die knapp darüber grün würden) oder Opt-in.
2. **Was zählt als Zeit?** Vorschlag: Wanduhr ab `start`, gestoppt wird nur eine Session auf *läuft*; eine Session auf *braucht dich* wartet schon mit Wort und wird nicht gestoppt. Soll ein Lauf, an dem jemand mit `claude attach` zusieht, als beaufsichtigt gelten und nicht gestoppt werden? (Ob Minimap ein fremdes `attach` erkennt, ist nicht geprüft.)
3. **Turns, Kosten, Kontext für den Autopilot:** Vorschlag: keine. Turns und Kosten lassen sich bei `claude --bg` nicht durchsetzen (Flags nur mit `--print`), Kosten misst `kosten` noch nicht verlässlich, Kontext bleibt bei den M15-Hinweisen. Eine Kostengrenze höchstens später als Opt-in, wenn `kosten` misst, in der Form des Workflow-Budgets (`cost`, `tokens`). Einverstanden, dass Q28 damit nur für die Zeit geöffnet wird?
4. **Schutzschalter:** Soll der Autopilot nach 3 Läufen in Folge mit *an Grenze gestoppt* anhalten („angehalten · 3 Läufe an Grenze gestoppt“), wie nach 3 gescheiterten Starts (Q14)?
5. **Farbe und Ort:** *an Grenze gestoppt* in Rot wie die Fehlerwörter (Q34) oder ungefärbt? Steht der Lauf unter „Hängengeblieben“ mit „Erneut starten“ oder nur unter „Letzte Läufe“? Vorschlag: Rot, unter „Hängengeblieben“ mit Grund „an Grenze gestoppt · Zeit“, damit nichts still liegen bleibt; zählt aber in Verlauf und Zählung getrennt von *hängengeblieben*.
6. **Stopp scheitert:** `claude stop` kann scheitern (`busy`, `elsewhere`, `cli-failed`). Vorschlag: Der Lauf bleibt offen, der Dialog zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund, kein neuer Versuch ohne Klick. Einverstanden?
7. **EXP-01 (Kriterium 3):** Auf diesem Rechner gibt es `%APPDATA%\Minimap\autopilot-runs.json` nicht; gezählt wurde nichts. Liegt der Verlauf auf einem anderen Rechner oder Profil? Das Zählskript steht in [research/grenzen/ergebnis.md](../research/grenzen/ergebnis.md). Bis dahin gilt die Schwelle 60 Minuten (03). Für das 90. Perzentil aus 03 bräuchte die Zählung Dauern, nicht nur Zahlen: Gibst du dafür Dauerklassen (etwa unter 15, 15–30, 30–45, 45–60, 60–90, über 90 Minuten) frei?
8. **Abschnitt in der Spec (Kriterium 5):** Den vorgeschlagenen Abschnitt „Abgrenzung zu `kosten` und M15“ (in der Antwort) in `spec.md` übernehmen?
9. **Bauticket (Kriterium 6):** Das vorgeschlagene Ticket „05 · Zeitgrenze für Autopilot-Läufe“ (in der Antwort) anlegen, sobald Frage 1 bis 6 entschieden sind?
10. **Specs veraltet:** #111 ist seit 2026-12-18 gemergt; `agent-harness/spec.md` und die Laufgrenzen-Spec nennen es noch „Draft-PR“ mit „Entwurfswerten“. Nachziehen?

## Answer

Stand 2026-12-19. Code gelesen auf `main@b81bb1bce` (dieser Worktree liegt 504 Commits dahinter, darum Pfade mit `git show main:<pfad>` öffnen). Anbietervertrag: `claude --help` von Claude Code 2.1.353 und die [CLI-Referenz](https://code.claude.com/docs/en/cli-reference). Keine Session gestartet, fortgesetzt oder beschrieben; keine Sessioninhalte gelesen.

### Grenzen je Ebene

D = durchsetzbar, B = nur beobachtbar, — = nicht möglich. „Stopp“ heißt: Minimap beendet den Lauf von außen, die Grenze greift erst bei der nächsten Lesung.

| Grenze | T · Terminal-Session (auch `claude --bg` des Autopilots) | N · native Session | M · eigener Modellaufruf | H · Host |
|---|---|---|---|---|
| **Zeit** | **D, nur als Stopp:** `claude stop <id>` für Hintergrund-Sessions (`src/main/adapters/claude-cli/index.ts:70`, `src/main/quit/stop.ts` `stopRunning`), PTY schließen für direkte Terminals (`closeTerminal`, `src/main/terminal/terminals.ts`). Einschränkung: Nur solange Minimap liest (Wächter lebt mit einem offenen Fenster, Q27; liest nur an oder mit offenem Dialog und bei geändertem Fingerabdruck, Q47, `src/main/autopilot/watcher.ts`); eine Frist braucht einen eigenen Weckzeitpunkt. Eine Session im Vordergrund eines fremden Terminals (`elsewhere`) ist nicht stoppbar. | **D:** Abbruch des Turns über `AbortController` (`interrupt`/`close` in `src/main/adapters/claude-native/index.ts:261`; Codex `src/main/adapters/codex/provider.ts:286`). Mit Frist schon gebaut für Inbox-Turns: `turnMinutes`/`chainMinutes` (`src/main/agent-inbox/delivery-engine.ts` `launch`, `src/main/agent-inbox/delivery-policy.ts:119`). | **D nach Spec** (Minimap stellt den Aufruf zusammen und kann `claude -p` beenden, `src/main/adapters/platform/claude-print-process.ts`); ein eigener Modellaufruf mit Zeitgrenze auf `main` nicht geprüft. | **D:** Gültigkeit einer Freigabe 8 h (`src/main/sessions/mail-grants.ts:83`). |
| **Turns** | **B** (nicht gebaut): Minimap könnte Züge im Transkript zählen, stoppen nur danach. `--max-turns` gilt laut CLI-Referenz nur mit `--print`, nicht für interaktive oder `--bg`-Sessions; in `claude --help` 2.1.353 nicht gelistet. | **D** zwischen Turns (jeder Turn ist ein Auftrag von Minimap): Schleife der Vorschauprüfung mit 8 Turns auf einer nativen Unterhaltung, Ergebnis `budget` (`src/main/sessions/native-verification.ts:120–144`); Aktivierungen und Delegationen je Inbox-Kette (`src/shared/agent-inbox/delivery.ts:57–58`). Innerhalb eines Turns nur über `--max-turns` im Print-Modus (Anbietervertrag, heute nicht übergeben, `printArgs` in `src/main/adapters/claude-native/request.ts:59`). | **D nach Spec**; auf `main` nicht eigens geprüft. | **—:** Der Host sieht keine Turns. Nächstes Verwandtes: 10 Aktionen und 3 neue Sessions je Freigabe (`mail-grants.ts:91`), Gleichzeitigkeit (Q8), 3 Fehlstarts (Q14); das sind keine Turn-Grenzen. |
| **Kosten** | **— im Lauf; B** nachträglich aus den Token-Angaben im Transkript (liest Minimap heute nicht; Sache von `kosten`). `--max-budget-usd` gilt nur mit `--print`. | **D über den Anbieter:** `--max-budget-usd` im Print-Modus, gegen eine Schätzung des Clients, kann überschritten werden; dass er auch laufende Subagents stoppt, gilt ab Claude Code 2.1.217 (CLI-Referenz). Heute nicht übergeben. **Offen:** Ob ein Ende an `--max-budget-usd` oder `--max-turns` `is_error` setzt, ist nicht belegt. `src/main/adapters/claude-native/output.ts` wertet `subtype` nicht aus und ruft `failure()` nur bei `is_error`; ohne `is_error` endete der Turn als `completed`, also still. | **D vor dem Schritt** nach Spec; auf `main` nicht eigens geprüft. | **D vor dem Schritt:** Workflow-Budget `cost`/`tokens` je Knoten und Lauf mit Schätzung, fehlende Schätzung zählt als unendlich (`src/shared/workflows/effects.ts:17`, `src/main/workflows/policy/ledger.ts:47–76`); Zulassung vor dem Schritt, kein Abbruch mitten im Schritt. |
| **Kontext** | **— als Grenze.** Claude verdichtet selbst; `--autocompact <auto\|tokens>` (in `--help` 2.1.353, nicht auf Print beschränkt) würde beim Start nur die Verdichtung verschieben, keine Grenze setzen, und griffe in die Schleife ein. Nicht gemessen. | **B:** `contextUsage` mit `contextWindow` (`src/main/adapters/claude-native/context-usage.ts:113`); Hinweise 70/85/95 % ohne automatische Aktion (M15, #100, Ticket 52). | **D nach Spec:** Minimap stellt den Kontext selbst zusammen. | **—** |

Folge: Für Autopilot-Läufe (T über `claude --bg`, Start in `src/main/autopilot/start-ticket.ts`) ist nur die **Zeit** durchsetzbar, und nur als Stopp von außen.

### Vorhandene Budgetmodelle (statt eines weiteren)

Auf `main` gibt es nicht drei, sondern vier Modelle:

| Modell | Ort | Art | Ende |
|---|---|---|---|
| Workflow-Budget (workflows/14) | `effects.ts` `usageSchema`, `policy/ledger.ts` `fits` | Zulassung vor dem Schritt, `cost`/`tokens` | Grund `budget`, Schritt hält mit Wort |
| Inbox-Grenzen | `src/shared/agent-inbox/delivery.ts:57–94`, `delivery-engine.ts` | Frist bricht laufende Arbeit ab (`turnMinutes` 10, `chainMinutes` 30), Zähler (`activations` 8, `delegations` 4), je Kette erweiterbar | `uncertain`/`blocked` mit `timeout`, `chain-timeout`, `activation-limit`, `delegation-limit` |
| Freigabe-Budget (#111, **gemergt 2026-12-18**) | `src/main/sessions/mail-grants.ts` | 10 Aktionen, 3 neue Sessions, 8 h | `rate-limited` |
| Schrittgrenze der Vorschauprüfung | `native-verification.ts` | 8 Schritte | `budget` |

Für den Autopilot passt das **Inbox-Muster** (Frist ab Start, Ende mit Grund aus einer geschlossenen Menge, Erweiterung bewusst). Eine spätere Kostengrenze übernimmt die Form `WorkflowUsage` (`cost`, `tokens`). Kein eigenes fünftes Modell: Die Art der Grenze am Lauf ist ein Wert aus `time` (später `cost`), wie die Gründe der Inbox.

### Spike EXP-09: Grenzen bei Terminal-Sessions

- `--max-turns`: CLI-Referenz „Limit the number of agentic turns (print mode only)“; nicht in `claude --help` 2.1.353. Für T unbrauchbar, für N nur über `--help`-Erkennung (Projektregel: Mindestversion und Erkennung, nicht pinnen); weil die Hilfe ihn nicht zeigt, wäre die Erkennung unsicher.
- `--max-budget-usd`: in `--help` und Referenz, „print mode only“, Schätzung, kann überschritten werden. Für T unbrauchbar, für N möglich.
- Stopp je Session-Art: Hintergrund (`--bg`, Autopilot) über `claude stop`, Unterhaltung bleibt, `claude attach`/`--resume` geht wieder (`stop.ts`); direktes Terminal: PTY schließen (`stop.ts` `halt`, `isDirectTerminal`); fremdes Terminal im Vordergrund: nicht stoppbar (`elsewhere`); nativ: Abbruch des Turns (`interrupt`); Inbox: Frist mit Abbruch. Flags an Minimaps eigenem Aufruf ändern keine Claude-Konfiguration (ADR 0028 bleibt gewahrt).

### EXP-01: Zählung der Autopilot-Läufe

Freigabe des Nutzers: nur `result`, `start`, `end`, `ticket` aus `%APPDATA%\Minimap\autopilot-runs.json`, nur Zahlen. **Ergebnis: Die Datei gibt es auf diesem Rechner nicht.** Nichts gezählt; Kriterium 3 bleibt offen. Das Skript für den Maintainer (gegen eine erfundene Datei geprüft) steht in [research/grenzen/ergebnis.md](../research/grenzen/ergebnis.md). Die lokalen Definitionen von EXP-01 und EXP-09 (`docs/research/feature-research/agent-harness/`) lagen nicht vor; maßgeblich war der Wortlaut der Kriterien. Bis zur Zählung gilt die Schwelle 60 Minuten aus 03.

### Vorschlag für den Autopilot (Kriterium 2, nicht entschieden)

1. **Nur eine Zeitgrenze je Lauf**, ab Werk an, 120 Minuten, im Dialog änderbar und abschaltbar (mit „Übernehmen“, Q31). Nach der Zählung auf etwa das Doppelte des 90. Perzentils.
2. **Gestoppt wird** nur ein Lauf auf *läuft*. *braucht dich* bleibt. Ob ein `attach` von außen (jemand sieht zu) erkennbar ist und den Stopp verhindern soll, ist nicht geprüft und offen.
3. **Keine Turn-, Kosten- oder Kontextgrenze** für den Autopilot (auf T nicht durchsetzbar). Kosten höchstens später als Opt-in, wenn `kosten` misst, in Form von `WorkflowUsage`. Q28 wird damit nur für die Zeit geöffnet; `kosten` bleibt ohne Budgets.
4. **Beim Erreichen:** Der Wächter ruft `stopRunning` (`claude stop`) innerhalb seiner Lesung (eine zur Zeit, `follow` in `watcher.ts`) und schreibt das Ergebnis, bevor die nächste Lesung beginnt: Stopp gelungen → `result: 'limit-stopped'`, `limit: 'time'`, `end`. Ein abgeschlossener Lauf ändert sich danach nicht mehr (`observedRuns` in `src/shared/autopilot/runs.ts`; `lateReview` greift nur bei `stuck` und `check-red`), sonst sähe die nächste Lesung die beendete Session und schriebe `stuck` (`sessionOutcome`). Ob `lateReview` auch für `limit-stopped` gelten soll (Session nach „Erneut starten“ bringt das Ticket doch in die Prüfung), entscheidet das Bauticket. Die Warteschlange zeigt das Ticket danach ohnehin unter „Hängengeblieben“ (Worktree ohne lebende Session, Q13), der Verlauf aber mit eigenem Wort. Dazu eine Zeile `**An Grenze gestoppt:** Zeit, 120 Minuten` in den Kommentaren des Tickets im Worktree (wie `**Check rot:**`). Kein Neustart ohne Klick (wie Q13); Unterhaltung und Worktree bleiben.
5. **Wort:** *an Grenze gestoppt · Zeit* (EN *stopped at limit · time*) im Dialog, im Verlauf und in der Zählung, getrennt von *hängengeblieben*.
6. **Stopp scheitert:** Kein Ergebniswort wird geschrieben, der Lauf bleibt offen (*läuft*), der Wächter merkt sich den gescheiterten Stopp neben dem Verlauf (wie gescheiterte Starts in `autopilot.json`), und der Dialog zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund (`busy`, `elsewhere`, `cli-failed`); kein stiller Abbruch, kein automatischer neuer Versuch.
7. **App zu:** Ohne offenes Fenster greift keine Grenze (Q10, Q27). Bei der nächsten Lesung stoppt der Wächter einen Lauf über der Grenze; `end` ist dann der Zeitpunkt der Beobachtung.

### Vorschlag für die Spec (Kriterium 5): Abschnitt „Abgrenzung zu `kosten` und M15“

> **Kosten.** `kosten` zeigt Verbrauch nach dem Lauf und kennt keine Budgets und Warnungen. Laufgrenzen beenden einen Lauf, sie rechnen kein Geld ab. Eine Kostengrenze für den Autopilot gibt es erst, wenn `kosten` den Verbrauch von Hintergrund-Sessions verlässlich misst, dann nur zuschaltbar und in der Form des Workflow-Budgets (`cost`, `tokens`). Die Zahlen liefert `kosten`, die Grenze und ihr Ergebniswort dieser Bereich.
>
> **M15.** Die Kontextmessung von M15 (#100, Ticket 52) zeigt Hinweise bei 70, 85 und 95 % und löst nichts aus. Dieser Bereich setzt keine Kontextgrenze und stoppt nie wegen einer Kontextschätzung. Hinweise sind keine Grenzen: Eine Grenze beendet den Lauf mit dem Wort *an Grenze gestoppt*, ein Hinweis lässt ihn laufen.

### Vorschlag für das Bauticket (Kriterium 6)

**05 · Zeitgrenze für Autopilot-Läufe** (`task`, Blocked by: 01)

- `limit-stopped` steht in `RUN_OUTCOMES` (`src/shared/autopilot/runs.ts`) und in der Valibot-Picklist des Verlaufs; der Lauf trägt die Art der Grenze als `limit` (`time`). Katalog `status.autopilotRun`: DE „an Grenze gestoppt“, EN „stopped at limit“, die Art als Zusatz in beiden Katalogen (`src/shared/i18n/de/status.ts`, `…/en/status.ts`). Unit-Test des Schemas.
- Der Wächter setzt eine Frist je Lauf und stoppt bei Ablauf einen Lauf auf *läuft* mit `stopRunning` innerhalb der Lesung; nach gelungenem Stopp steht `limit-stopped` im Verlauf, bevor die nächste Lesung beginnt, und wird nie zu `stuck`. Unit-Test mit Fake-Uhr und Fake-CLI.
- Ein gescheiterter Stopp zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund. Unit-Test je Grund.
- Die Grenze ist im Dialog einstellbar (ab Werk nach Entscheidung des Nutzers) und gilt mit „Übernehmen“. Komponententest.
- Das Ticket im Worktree bekommt die Zeile `**An Grenze gestoppt:**`; kein Neustart ohne Klick. E2E-Journey im Autopilot-Job mit Fake-Session.
