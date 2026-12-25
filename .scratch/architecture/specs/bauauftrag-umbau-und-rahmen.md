# Gemeinsamer Bauauftrag: Umbau der Zielarchitektur (#369) und App-Rahmen als Hülle (#357)

**Stand:** entschieden am 25. Dezember 2026 (Plan der Zielarchitektur, E238 bis E245; Plan des Rahmens, Entscheidungen 76 und 77). Wo dieser Auftrag von älteren Zeilen der zwei Pläne abweicht, gilt er.

Eine Orchestrator-Sitzung in der Cloud baut beide Vorhaben nebeneinander, in Paketen und nach Meilensteinen. Dieses Dokument ist ihr Auftrag: Es steht für sich und nennt, wo alles liegt. Der [Startprompt](startprompt-orchestrator.md) verweist hierher.

## Erwartetes Ergebnis

1. Beide Pull Requests sind gebaut: jedes Ticket beider Bausätze steht mit Haken in der Prüfspalte, oder es parkt mit einem genannten Grund bei einer genannten Person.
2. Die Zielarchitektur ist erreicht und belegt: jede Muss-Anforderung beider Pläne hat an ihrem Meilenstein den Beleg aus der [Tabelle der Belege](../research/einordnung/r-belege-je-meilenstein.md).
3. #369 ist so weit, dass der Nutzer es bereit setzt und `CI grün` bekommt, danach #357. Bereit setzen und mergen tun Menschen.

## Was gebaut wird

| | Umbau der Zielarchitektur | App-Rahmen als Hülle |
| --- | --- | --- |
| Pull Request | #369, Entwurf, Stufe `refinement`, `ready-for-dev` | #357, Entwurf, Stufe `refinement`, `ready-for-dev` |
| Branch | `feature/zielarchitektur-umbau-tickets` | `feature/app-rahmen-als-huelle` |
| Plan | [Zielarchitektur](zielarchitektur.md) (E1 bis E290, A1 bis A28) | `.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md` auf seinem Branch (Entscheidungen 1 bis 77, A1 bis A22) |
| Tickets | Tabelle „Tickets des Umbaus“ im Plan, in 24 Bereichen unter `.scratch/<bereich>/issues/` | `.scratch/oberflaechen-architektur/issues/` auf seinem Branch |
| Bausatz | die 261 Zeilen der Tabelle „Tickets des Umbaus“ mit `ready-for-agent` (258 Aufgaben, 3 Fehler). Andere Tickets derselben Bereiche mit diesem Status gehören nicht dazu | 52 Tickets mit `ready-for-agent` unter `oberflaechen-architektur/issues/`: 54 ohne 02 und 76 |
| Wo der Code liegt | Hauptprozess, `src/shared`, Vertrag, CLI; nur 3 Tickets nennen Dateien im Renderer | Renderer: Rahmen, Register, Kern-Erweiterungen der Oberfläche; kein Hauptprozess |
| Stand des Branches | folgt `main`, noch kein Code | weit hinter `main` (329 Commits am 25.12.), noch kein Code |

Die zwei Vorhaben teilen wenige Dateien (Abschnitt „Geteilte Dateien“). Darum laufen sie nebeneinander.

## Die Sitzung in der Cloud

Was die Doku der Cloud-Sitzungen sagt (Stand 25.12., [Umgebungen](https://code.claude.com/docs/en/cloud-environments.md), [Sitzungen](https://code.claude.com/docs/en/claude-code-on-the-web.md), [Workflows](https://code.claude.com/docs/en/workflows.md)):

- Die Sitzung startet als frischer Klon auf einem Branch. Sie darf jeden Branch pushen; gelöscht werden kann kein Branch, und Tags gehen nicht.
- Etwa 4 Kerne, 16 GB Speicher, 30 GB Platte. Ein Befehl läuft höchstens 10 Minuten im Vordergrund; Längeres läuft im Hintergrund.
- Nach einigen Minuten ohne Arbeit pausiert die VM und kann später verfallen. Dann bleiben nur das Gespräch und die Ergebnisse der Workflows; **nicht gepushte Commits, Dateien, Subagenten und Hintergrundläufe sind weg.**
- `gh pr …` und `gh issue …` scheitern am Proxy mit 403 (GraphQL); `gh api repos/MichaelKayos/Minimap/…` (REST) geht.
- Ein Workflow nimmt unterwegs keine Antwort des Nutzers an. Eine Frage an ihn beendet den Zug; die Antwort kommt später.

### Vorflug

Der erste Schritt der Sitzung, als Prüfung, nicht als Annahme. Scheitert ein Punkt und lässt er sich nicht umgehen, berichtet die Sitzung und endet.

1. **Klon:** `git rev-parse --is-shallow-repository`; ist er flach, vor jedem Merge und jedem Vergleich mit `main` vertiefen. Dann `git fetch origin main` und `git fetch origin feature/app-rahmen-als-huelle:feature/app-rahmen-als-huelle`: `origin/main` muss sich auflösen lassen, und den Branch des Rahmens muss es **lokal** geben.
2. **Installation:** `npm ci`, danach ein Unit-Test einer Datei und `npm run check:push`. Fehlt ein Host (Electron, `node-pty`), ist das ein Halt für den Nutzer: Er öffnet das Netz der Umgebung.
3. **Zwei Arbeitsbäume:** Die Sitzung startet auf `feature/zielarchitektur-umbau-tickets`. Für den Rahmen legt sie nach Punkt 1 und 2 einen zweiten an (`npm run worktree:add -- feature/app-rahmen-als-huelle`) und wechselt mit `EnterWorktree` und seinem `path`. Ohne den lokalen Branch legte das Skript einen neuen Branch dieses Namens vom Umbau an; dann abbrechen und Punkt 1 nachholen.
4. **Push, echt geprobt:** `git push origin HEAD:refs/heads/pr-369/stand` und aus dem Arbeitsbaum des Rahmens `git push origin HEAD:refs/heads/pr-357/stand`. Das startet keine CI. Ein `--dry-run` belegt nichts.
5. **GitHub:** `gh api repos/MichaelKayos/Minimap/pulls/369` und `…/357`. Skills, die `gh pr …` rufen (Akte, Stufe, Beschreibung, Labels), ersetzt die Sitzung durch REST oder führt sie als „offen für den Nutzer“ im Bericht.
6. **Budget:** `free -g`, `nproc`; ob die E2E starten (`xvfb-run`).
7. **`main` in den Rahmen:** Der Branch des Rahmens liegt weit hinter `main` und hat einen Konflikt; solange startet GitHub dort keinen Lauf. Die Sitzung mergt `origin/main` lokal in den Rahmen-Branch, bevor sie freie Tickets rechnet oder etwas zählt. Im Konflikt um eine Ticket-Datei gilt die Fassung von `main`. Der Merge fährt mit dem ersten Paket des Rahmens.
8. **Tore:** ob #351, #333 und #352 in `main` liegen (`gh api …/pulls/<n>`, Feld `merged`). Die Sitzung fasst diese Pull Requests nie an und abonniert sie nicht; sie sieht einen Merge am geholten `main`.
9. **Wiederanlauf:** Gibt es `pr-369/stand` oder `pr-357/stand` schon mit Arbeit, holt die Sitzung sie und den Branch des Pull Requests und mergt beide in den lokalen Stand, nie zurücksetzen. Der Baubericht sagt, was gemergt und was belegt ist.

## Integration: zwei Branches, der Rahmen folgt dem Umbau

- Jeder Pull Request behält Branch, Worktree und Akte. Beide bleiben Entwurf, bis ihr eigenes Inkrement gebaut ist.
- **Abgleich an jedem Meilenstein, in eine Richtung:** Der Orchestrator mergt `origin/main` in beide Branches und danach den Umbau-Branch in den Rahmen-Branch, und zwar dessen letzten Stand mit `Entwurf grün`. Den Rahmen-Branch mergt er nie in den Umbau. `main` allein kommt öfter (Abschnitt „`main` bewegt sich“).
- Der Umbau geht zuerst nach `main`, der Rahmen danach. Die Beschreibung von #357 sagt das.
- Folge: Ein Ticket des Rahmens, das Code des Umbaus braucht, baut nach dem nächsten Abgleich. Ein Ticket des Umbaus darf keinen Code des Rahmens brauchen. Das trifft heute auf keins zu; erweiterungen/86 braucht nur den Entwurf aus Ticket 13 des Rahmens und liest ihn im Worktree des Rahmens.
- Konflikte eines Abgleichs löst der Orchestrator im Rahmen-Branch, nie durch Ändern des Umbau-Branches.

## Meilensteine

Ein Meilenstein nennt, was mindestens gebaut sein muss, bevor abgeglichen und berichtet wird. Freie Tickets späterer Meilensteine zieht der Lauf vor, wenn Schreiber frei sind und ihre Blocker erfüllt sind. Die Zahlen stammen aus der Simulation beider Bausätze (Stand vom 25.12.; die Blocker stehen in den Tickets, und die Sitzung rechnet die freien Tickets vor jedem Paket neu).

| # | Umbau (#369) | Rahmen (#357) | Voraussetzung | Endet mit |
| --- | --- | --- | --- | --- |
| M1 Sofort | 17 Tickets ohne offenen Blocker: das Projekt-Kit (Schritt 12), agenten-zugriff/37 und 58, mcp-server/18, sessions/94 und was daran hängt | 11 Tickets: 03, 04, 07; Stufe 0 (16 bis 20); 73 bis 75. Nicht 02 und 76 (siehe unten) | keine | Abgleich; Bericht |
| M2 Ein Tor | 40 Tickets der Schritte 1 bis 4 bis zum Hypothesentest workflow-board/68, darin erweiterungen/96, 97 und agenten-zugriff/65 | Stufen 1 bis 3, 17 Tickets: 21 bis 28 und 30 bis 38 | #351 in `main`; für den Rahmen dazu das Gate-Urteil aus Ticket 15 (nach 12, 13, 14) | Halt nach workflow-board/68 (E97); Urteil „weiter oder parken“ (Ticket 39); Abgleich |
| M3 Kern und Schichten | 53 Tickets: Schritte 5 (Session-Kern), 6 (Harness 1 und 2), 7 (Einstellungen), die sechs Tickets aus Schritt 4, die auf #333 warten, und agenten-zugriff/66 (E286) und 67 (E284); beide halten M2 nicht auf | Stufe 4, 5 Tickets (40 bis 43, 72), dazu 29 nach app-rahmen/134 | Hypothese trägt oder der Nutzer entscheidet weiter; #333 und #352 in `main` für die Tickets, die sie nennen; Ticket 39 sagt „weiter“ | Abgleich; Bericht |
| M4 Bereiche | 111 Tickets: Schritte 8 (Harness 3 bis 7), 9 (übrige Bereiche in den Katalog) und 11 (HTTP und Remote Control), dazu geteilte-domaene/18 (Azure DevOps im Projekt-Kit) | Stufe 5, 17 Tickets: die Umzüge 45 bis 61; 45 bis 47 nach Ticket 44 | je Umzug: Regel „Umzug nach dem Umbau des Bereichs“ unten | Abgleich; Bericht |
| M5 Sonderrechte | 40 Tickets des Schritts 10 (Host-Dienste); erweiterungen/86 nach Ticket 13 des Rahmens | Stufen 6 und 7 und die Importe ohne Stufe: 62 bis 66 | 62 und 64 bis 66 verlassen `needs-info` mit dem Entwurf aus Ticket 13 | Abgleich |
| M6 Abschluss | volle lokale Prüfung, `final-check`, Beschreibung; der Nutzer setzt #369 bereit | nach dem Merge von #369: `main` mergen, volle Prüfung; der Nutzer setzt #357 bereit | jedes Ticket in der Prüfspalte oder nur noch mit Kriterien offen, die den vollen Lauf brauchen | zwei bereite Pull Requests, #369 zuerst; danach die letzten Haken aus `CI grün` |

**Rahmen 02 und 76 baut die Sitzung nicht.** Ticket 02 (Store `view` teilen) ist auf `main` schon gebaut und steht dort in der Prüfspalte (Commit `45709bd52`); nach dem Merge von `main` gilt diese Fassung, und die Tickets 18 und 25 zählen gegen den geteilten Store. Ticket 76 (Entwurf des Schnitts) ist damit überholt und zurückgezogen (`wontfix`, Entscheidung 77 des Rahmens).

## Pakete und CI

Die CI ist knapp. Sie belegt Pakete, nicht einzelne Tickets. Die Zahlen stehen in der Erhebung [Was ein Push in der CI kostet](../research/einordnung/s-ci-kosten-je-push.md).

**Was gilt**

- Nur ein Push auf den Branch eines Pull Requests startet die CI. Ein Push auf einen Branch ohne Pull Request startet nichts.
- Die Auswahl gilt dem ganzen Diff des Pull Requests. Sobald er `src/main/` oder `src/shared/` berührt, fährt **jeder** Push das Maximum des Entwurfs: rund 35 Runner-Minuten. Die Kosten hängen an der Zahl der Pushes, nicht an ihrer Größe. Nach dem ersten Abgleich mit dem Umbau gilt das auch für jeden Push auf #357.
- Ein zweiter Push bricht den laufenden Lauf ab; der überholte Commit bekommt kein `Entwurf grün`.
- Der Entwurfslauf prüft nicht alles: Von den Regeltests unter `tests/lint/` laufen nur vier, dazu kein ganzes ESLint, keine Coverage, keine ganze E2E-Stufe. Das alles läuft erst am bereiten Pull Request, also an M6.

**Ein Paket**

Ein Paket sind die Tickets eines Pull Requests, die zwischen zwei Pushes gebaut werden: so viele, wie ohne Halt frei sind, in einer oder mehreren Wellen. Richtwert 10 bis 25 Tickets; ein Meilenstein hat wenige Pakete je Pull Request, nicht eins je Ticket.

1. **Bauen:** je Ticket ein Schreiber im eigenen Teil-Worktree. Er prüft nur die eigenen Testdateien (`npx vitest run <datei>`); er setzt keinen Haken und kein `stage` und fährt weder `check:fast` noch E2E noch `quality:change`. Das steht in seinem Auftrag, weil `AGENTS.md` ihm sonst das Gegenteil sagt. Der Orchestrator mergt ein Ticket nach dem anderen in den lokalen Branch des Pull Requests. Ein Ticket, das `.github/workflows/` ändert, mergt er zuletzt im Paket und sichert sofort; lehnt GitHub den Push ab, nimmt er den Merge zurück (Revert), und das Ticket parkt beim Nutzer.
2. **Sichern:** Nach jedem gemergten Ticket und vor jeder Pause oder Frage schiebt der Orchestrator den lokalen Stand auf den Sicherungs-Branch: `git push origin HEAD:refs/heads/pr-369/stand` (für den Rahmen `pr-357/stand`). Das startet keine CI und überlebt den Verfall der VM. Nur vorwärts, nie mit Gewalt. Der Baubericht fährt mit jeder Sicherung mit.
3. **`main` holen:** vor den Prüfungen des Pakets (Abschnitt „`main` bewegt sich“).
4. **Lokal prüfen, hintereinander:** `npm run check:fast -- origin/main`, `npm run check:push -- --voll`, `npm run quality:change`, dazu beim Namen jeder Regeltest, den ein Ticket des Pakets anlegt oder berührt (`npx vitest run --project lint tests/lint/<datei>`). E2E nur für eine Journey, die das Paket ändert, und nur, wenn sie in der VM startet; sonst belegt sie die CI. Das weicht von `AGENTS.md` ab (dort E2E `--affected` vor den Haken, und die schnelle Schleife je Ticket). Der Nutzer hat das für diese Sitzung bestätigt (E245). Was ein grüner CI-Lauf auf genau demselben Commit schon gefahren hat, wird nicht lokal wiederholt (E277).
5. **Wächter:** die Durchsicht aus dem Abschnitt „Wächter der Zielarchitektur“. P0 und P1 sind behoben, bevor gepusht wird; für einen, der schon in `main` steckt, gilt E279 (Abschnitt „Wächter der Zielarchitektur“).
6. **Ein Push** auf den Branch des Pull Requests, und nur, wenn dort kein Lauf mehr läuft. Direkt davor holt die Sitzung `main` und den Branch selbst noch einmal: Auf den Branch schreiben auch andere (Sitzungen mit dem Nutzer zu den Tickets für Menschen, die Pflege der Akte); ihr Stand wird gemergt, nie überschrieben. Kollidiert das Neue, mergt sie und wiederholt `check:fast`. Der Push trägt alles Wartende mit: den Merge von `main`, die Haken des vorigen Pakets, Akte und Baubericht. Nie ein Push nur mit Doku auf einen Pull Request mit Code.
7. **Lesen:** `gh api "repos/MichaelKayos/Minimap/commits/<sha>/check-runs?per_page=100"`; der Job heißt `Entwurf grün`. Erscheint kein Lauf, liest die Sitzung `mergeable` am Pull Request: Bei einem Konflikt mit `main` startet GitHub keinen. Währenddessen baut die Sitzung am nächsten Paket weiter, pusht aber nicht.
8. **Grün:** Die Tickets des Pakets bekommen ihre Haken und gehen in die Prüfspalte (`stage: verify`; `docs/agents/issue-tracker.md`, „Closing implementation tickets“), mit dem Commit des grünen Laufs als Beleg. Diese Änderung fährt mit dem nächsten Push. Ein Kriterium, das Windows, macOS oder das Paket braucht, belegt kein Entwurfslauf: Es bleibt offen mit einer Notiz, und sein Ticket bleibt bis zum vollen Lauf an M6 vor der Prüfspalte; als Blocker zählt es trotzdem als erfüllt (E245).
9. **Rot:** Das Paket ist nicht belegt. Der Fehler wird behoben, bevor ein weiteres Ticket in diesen Branch gemergt wird; die Ausgabe steht unter `## Comments` des betroffenen Tickets. Ein Lauf, der ohne Runner scheitert, startet von selbst neu.

**Kleines vor dem Urteil (E280).** Kleine Behebungen (P2) und reine Dokumente dürfen mit grünen Prüfungen in den Stand (`pr-<n>/stand`), bevor das Review geurteilt hat; es prüft sie danach. Zwei Ausnahmen: nicht, während ein Schnitt geprüft wird, und nie, wenn sie Kriterien oder Entscheidungen ändern.

**Je Meilenstein einmal, allein:** `npm run check` mit `MINIMAP_TEST_WORKERS=2`, kein Schreiber daneben. Er misst lokal, was der Entwurfslauf auslässt. Bricht die VM ihn ab, laufen an seiner Stelle einzeln die Regeltests (`npx vitest run --project lint`) und das ganze ESLint; der Bericht sagt, was nicht lief.

## `main` bewegt sich

Neben dem Bau läuft die Entwicklung weiter; `main` ändert sich täglich.

- **Wann:** `origin/main` kommt vor den Prüfungen jedes Pakets in den Branch des Pakets und noch einmal direkt vor dem Push, sonst nicht zwischendurch und nie als eigener Push. Der Abgleich am Meilenstein (auch Umbau in den Rahmen) fährt mit dem ersten Paket des nächsten Meilensteins. Ein Schreiber, dessen Ticket noch läuft, holt den neuen Stand des Branches in seinen Teil-Branch (Merge, keine neue Geschichte).
- **Konflikte** löst der Orchestrator im Branch. Zieht `main` eine Datei um, die ein Ticket nennt, steht der neue Ort unter `## Comments` des Tickets; die Kriterien bleiben.
- **`main` bricht eine Regel des Umbaus** (ein neuer Eintrag im Fenstervertrag ohne Operation, ein neuer Weg am Tor vorbei, ein neues `core`-Glied, eine Einstellung an der Schicht vorbei): Der Abgleich führt es so nach, wie das Ticket der Gruppe es für den Bereich vorgibt, und der Bericht nennt es. Braucht es eine Entscheidung, die der Plan nicht trägt, parkt es als Frage an den Nutzer; die Regel wird dafür nicht gelockert und keine Erlaubnisliste verlängert.
- **`main` bringt neue Importe des Rahmens in einen Bereich:** dasselbe im Rahmen-Branch; die Listen aus Stufe 0 wachsen nur durch `main`, nie durch ein Ticket.
- **Tore:** Nach jedem Holen prüft die Sitzung, ob #351, #333 oder #352 dazugekommen sind, und rechnet die freien Tickets neu.
- **Zählungen gegen `main`** (etwa „keine geänderte `expect(`-Zeile“, A21 des Rahmens) laufen erst nach dem Holen.

## Wächter der Zielarchitektur

Der Orchestrator stellt fest, dass gebaut wird, was die Pläne entschieden haben, nicht nur, dass die Tests grün sind.

- **Je Paket, vor dem Push:** Ein frischer, nur lesender Subagent, der keins der Tickets gebaut hat, liest die Diffs der gemergten Tickets des Pakets (je Merge `git diff <merge>^1 <merge>`, nicht den Bereich seit dem letzten Push, der auch `main` enthält) gegen die Entscheidungen und Anforderungen, die seine Tickets nennen, gegen `docs/architecture.md` und gegen die elf Abweichungen unten. Er meldet P0 bis P2 mit Stelle. P0 und P1 behebt ein Schreiber; der Orchestrator ändert dafür keine Regel und kein Kriterium.
- **Je Meilenstein:** Für jede Anforderung, deren Meilenstein erreicht ist, erbringt die Sitzung den Beleg aus der [Tabelle der Belege](../research/einordnung/r-belege-je-meilenstein.md) und schreibt ihn in den Baubericht: der Regeltest läuft und scheitert an seiner Gegenprobe, die Zählung ergibt die erwartete Zahl. Dazu `npm run wertstrom:spur` für beide Pläne und der volle lokale Lauf. Fehlt ein Beleg, ist der Meilenstein nicht erreicht; die Sitzung sagt das und baut nach.
- **Schon in `main` (E279):** Ein P0 oder P1, der schon in `main` steckt, hält keinen Meilenstein auf. Er bekommt ein eigenes Ticket und steht in der Freigabe offen dabei. Was der Umbau verursacht oder verschlimmert, hält weiter auf; der Befund belegt das am Stand von `main`.
- **Listen schrumpfen nur:** `tests/lint/core-glieder-erlaubt.ts`, die Ausnahmelisten der Regeltests und die Listen aus Stufe 0 des Rahmens bekommen durch kein Ticket eine Zeile dazu, außer ein Kriterium verlangt es ausdrücklich: erweiterungen/63 trägt die bisher unsichtbaren Ports der Interaktionen mit Grund in `core-glieder-erlaubt.ts` ein und zählt dafür vor dem Bau gegen `main` neu. Ein Regeltest wird nicht abgeschwächt, übersprungen oder gelöscht, um ein Paket grün zu bekommen.
- **Doku:** `docs/architecture.md` (Abschnitt „Zielarchitektur“) und die ADRs sagen nach jedem Meilenstein, was gebaut ist.
- **M6:** `final-check` über jeden der zwei Pull Requests, danach der volle Lauf der CI am bereiten Pull Request.

**Abweichungen, die ein Schreiber leicht einbaut** (Liste des Lesers je Paket):

1. Ein neuer fachlicher Eintrag im Fenstervertrag ohne Operation im Katalog und ohne Zeile in der geschlossenen Liste (A2).
2. Ein Gesicht (CLI, MCP, HTTP, Fenster-Route, Remote Control) ruft einen Handler oder Fachdienst direkt statt durch das Tor; oder ein Gruppenticket ändert Dateien der Gesichter (A3).
3. Eine schreibende Operation unter `control`; eine Operation, die Zugriff, Token, Aktivierung, Kopplung oder Vertrauen erteilt, ohne das Merkmal „nur der Mensch“ (A11, A23).
4. Ein zweiter Schreiber in eine Session: eine weitere Instanz der Schreibreservierungen, `write` an einem `PtyHandle` außerhalb von `src/main/terminal`, ein still verworfener Auftrag (A24).
5. Ein Lauf zum Modell am Harness vorbei; oder umgekehrt eine Grenze, ein Hook oder eine geänderte Konfiguration im Weg der Terminal-Sessions (A6, A8, ADR `0028`).
6. Ein neues `core`-Sonderrecht oder eine neue Zeile in seiner Erlaubnisliste, die kein Kriterium verlangt (A10).
7. Eine Einstellung an der Schicht vorbei; ein Schlüssel mit Rechten aus `.minimap/`; die Vorgabe statt des strengsten Werts; ein Umzug ohne Sicherung (A14, A28).
8. `electron` außerhalb von `src/main/adapters/electron/`; ein Handler, der ein Fenster statt der Umgebung des Aufrufers nimmt; der Grund `no-window` fehlt (A1).
9. Ein neuer Import des Rahmens in einen Fachbereich, auch aus einem Ticket des Umbaus; ein Bereich, der einen Store des Rahmens statt der schmalen API nimmt (Rahmen A1, A17).
10. Ein neuer Wert in einer festen Liste des Rahmens (`CORE_RIBBON_AREAS`, `simplePages`, `PageKind`, `Content`, `PluginPaneKind`) oder ein neuer Beitrag nach Maß (Rahmen A3, A7).
11. Still geändertes Verhalten oder Gespeichertes: eine geänderte `expect(`-Zeile eines bestehenden Tests, ein umbenannter gespeicherter Name, ein Schema, das Unbekanntes verwirft (Rahmen A6, A10, A21).

## Halte und Menschen

Die Sitzung hält nie als Ganzes. Ein Halt parkt nur, was an ihm hängt; das andere Vorhaben und freie Tickets laufen weiter.

| Halt | Wer | Was daran hängt |
| --- | --- | --- |
| Merge von #351 | sein Besitzer; die Sitzung fasst #351 nicht an | Umbau M2; Rahmen ab Ticket 21 (`src/shared/plugins/define.ts`) |
| Merge von #333 und #352 | ihre Besitzer | die Umbau-Tickets, die sie unter „Wartet auf“ nennen oder an einem solchen hängen: 77 an #333, 31 an #352 (Stand der Simulation) |
| Rahmen 12 (Terminal-Versuch), 13 (Entwurf), 14 (ADR), 44 (Invarianten der Sessions) | Sitzung mit dem Nutzer | Rahmen ab Stufe 1; 44 nur für 45 bis 47 |
| Rahmen 15 (Gate-Urteil) und 39 („weiter oder parken“) | der Nutzer urteilt | Stufen 1 bis 3; Stufen 4 bis 7 |
| workflow-board/68 (Hypothesentest, E97) | die Sitzung berichtet; scheitert er, entscheidet der Nutzer | Umbau ab M3 |
| Rahmen 62 und 64 bis 66 verlassen `needs-info` | der Nutzer, nach dem Entwurf aus Ticket 13 | Stufen 6 und 7 des Rahmens |
| Auswahl aus `final-check` (M6) | der Nutzer wählt, welche Befunde gebaut werden | der Schritt „bereit“ |
| Bereit setzen und Label `alle-systeme` (M6) | der Nutzer: Aus der Cloud geht `gh pr ready` nicht, und der Lauf auf Windows und macOS kostet | `CI grün` und die Kriterien je System |
| Rahmen 01, 09, 11 und die Bibliothek (67, 69 bis 71) | der Nutzer | nichts aus dem Bausatz |

**Ausgang beim Parken.** Ist für beide Pull Requests kein Ticket mehr frei, wartet die Sitzung nicht: Sie pusht das offene Paket, wartet auf seinen Lauf, setzt bei `Entwurf grün` die Haken, schreibt den Baubericht und schiebt Haken und Bericht nur auf den Sicherungs-Branch (kein Lauf für Doku allein); sie fahren mit dem nächsten Paket auf den Pull Request, und der Bericht sagt das. Dann nennt sie je Halt die Person und was daran hängt, und beendet den Zug. Der Nutzer setzt sie mit einer Nachricht fort, sobald ein Halt fällt. Ein Start vor dem Merge von #351 endet darum nach M1: Der Umbau wartet dann auf #351, der Rahmen auf die Tickets 12 bis 15. An M6 ist der letzte Push der, den der Nutzer bereit setzt.

Die Sitzung schließt kein Ticket. Ein gebautes Ticket bekommt seine Haken und geht in die Prüfspalte, sobald sein Paket `Entwurf grün` hat; als Blocker zählt es innerhalb der Sitzung als erfüllt, sobald es in den Branch seines Pull Requests gemergt ist (für Blocker im anderen Branch: nach dem Abgleich).

## Schreiber und Worktrees

- Je Ticket ein Schreiber in einem eigenen Teil-Worktree: `npm run worktree:add -- --pr 369 <name>` oder `--pr 357 <name>`; scheitert das in der Cloud an `gh`, dann `npm run worktree:add -- pr-369/<name> --from feature/zielarchitektur-umbau-tickets` (für den Rahmen entsprechend). `<name>` ist das Ticket: `<bereich>-<NN>`. Der Schreiber betritt ihn mit `EnterWorktree` und seinem `path`. Fertig mergt der Orchestrator mit `npm run worktree:merge -- pr-<n>/<name>` in den Branch des Pull Requests; ohne `gh pr …` nennt er das Ziel mit `--into <branch>`.
- In einen Branch mergt immer nur der Orchestrator, ein Ticket nach dem anderen.
- **Zahl der Schreiber:** höchstens drei je Pull Request, zusammen höchstens sechs, und nur mit getrennten Dateien (E241). Das ist die Obergrenze, nicht das Ziel: Vor jeder Welle misst die Sitzung freien Speicher und Kerne (`AGENTS.md`, „Resource budget“; ein Viertel des Speichers bleibt frei) und nimmt, was das Budget trägt. In der Cloud mit 4 Kernen und 16 GB sind das zwei bis drei Schreiber, solange sie nur ihre eigenen Testdateien fahren; die Prüfungen des Pakets und der volle Lauf stehen allein.
- Gruppen eines Bereichs bauen nacheinander, Bereiche nebeneinander (wie im Bauauftrag des Umbaus). Wellen und Übergabe an die Schreiber wie in `implement-feature`, mit den Abweichungen dieses Auftrags: zwei Pull Requests, Pakete statt Prüfung je Ticket, kein Halt als Ganzes. Die zwei Fähigkeiten, die der Plan unter „Neu genutzte Fähigkeiten“ als `offen` führt, halten die erste Welle nicht: Ihr Probelauf ist je ein Ticket (agenten-zugriff/36 nach E157, agentenwerkzeuge/07 nach E156).
- Je Welle ein Workflow: je Ticket ein Schreiber, der sein Ticket, die genannten Entscheidungen und die geteilten Dateien bekommt. Leser (Wächter, Erhebungen) zählen nicht als Schreiber.

## Geteilte Dateien

| Datei | Wer zuerst | Regel |
| --- | --- | --- |
| `src/shared/plugins/define.ts` | Umbau (`operations`, `calls`) | Der Rahmen ergänzt `views` und `replaces` nach dem Abgleich (Tickets 21, 30) |
| die vier Listen der Erweiterungen (`src/shared/plugins/index.ts`, `contracts.ts`, `src/main/ipc/plugins/index.ts`, `src/renderer/src/plugins/index.ts`) und `scripts/quality/plugin-removal.json` | beide | Rahmen 26 trägt 15 feste Erweiterungen ein. erweiterungen/59 ersetzt die Listen am Ende des Umbaus durch erzeugte Verzeichnisse (E182); nach dem Abgleich erzeugt der Rahmen sie neu |
| `src/shared/settings.ts` (`sidebarTabs`, `ribbonOrder`) | Umbau: app-rahmen/134 | Rahmen 29 öffnet das Schema am neuen Ort, nach dem Abgleich |
| Bereich Einstellungen (`components/settings`, `settings/settings-sections.ts`) | Umbau: app-rahmen/121 | Rahmen 53 zieht danach um |
| `src/renderer/src/frame/plugin-slots.ts`, `PluginSlots` | Umbau: erweiterungen/86 (`studioFrame`, `openQuestion`) | Rahmen 62 nimmt die übrigen Plätze nach Maß |
| `src/shared/contract/stored-layout.ts` | Rahmen 34 | Der Umbau ordnet das Layout als fensterprivat ein und ändert die Datei nicht |
| `src/shared/agent-api/view.ts` (`viewSubjectSchema`) | Umbau | Öffnet Rahmen 34 Felder und Seiten, führt der Rahmen die Menge der Subjekte nach |
| erzeugte Typen von `packages/extension-api` | keiner | nach jedem Abgleich neu erzeugen |
| `docs/architecture.md`, `GLOSSARY.md`, `docs/breaking-changes.md`, `docs/howto/neue-kern-erweiterung.md` | beide | je Ticket nur der eigene Absatz; Konflikte löst der Abgleich im Rahmen-Branch |
| `docs/adr/` | beide | Nummer erst beim Schreiben vergeben. `0054` bis `0056` sind auf dem Umbau-Branch belegt, die nächste freie ist `0057`; der Rahmen vergibt erst nach dem ersten Abgleich mit dem Umbau |

Zwei Listen heißen „Erlaubnisliste“: `tests/lint/core-glieder-erlaubt.ts` gehört dem Umbau (Schritt 10), die Liste der Importe des Rahmens aus Ticket 17 dem Rahmen. Kein Schreiber leert die andere.

## Regeln zwischen den Vorhaben

1. **Neue Oberfläche des Umbaus liegt im Ordner ihres Bereichs.** Kein Umbau-Ticket legt einen neuen Import in `components/frame`, `frame/`, `App.vue`, `ui`, `start`, `setup`, `search` oder `extensions` an. Die Listen aus Stufe 0 des Rahmens dürfen nur schrumpfen; ein neuer Import ließe `quality:change` nach dem Abgleich scheitern.
2. **Umzug nach dem Umbau des Bereichs.** Ein Umzug der Stufe 5 (Rahmen 45 bis 61) beginnt erst, wenn kein offenes Umbau-Ticket mehr Dateien dieses Bereichs im Renderer ändert und der Abgleich danach gelaufen ist. Der Orchestrator stellt das vor der Welle fest: Er liest die offenen Umbau-Tickets des Bereichs. Fest steht: Rahmen 53 nach app-rahmen/121.
3. **Kennungen:** ein Präfix je Bereich, der zugleich die Kennung der festen Kern-Erweiterung ist (E146). Rahmen 26 legt die Erweiterungen `sessions`, `board`, `settings` und die übrigen als Hülle der Oberfläche an; die Operationen bleiben, wo der Umbau sie hinlegt (E192).
4. **Einstellungen:** Die Schicht bleibt im Kern; die Erweiterung `settings` des Rahmens ist nur die Seite (E147).
5. **Rahmen 21 baut erst, wenn #351 in `main` liegt** und abgeglichen ist.

## Was die Sitzung nicht tut

- Kein Ticket schließen, keinen Pull Request bereit setzen (das tut der Nutzer an M6), nichts mergen nach `main`, keinen neuen Pull Request öffnen.
- #351, #333, #352 und andere fremde Pull Requests und Branches nicht anfassen, auch nicht kommentieren.
- Keine Geschichte umschreiben, kein Push mit Gewalt. Gepusht werden nur die zwei Branches der Pull Requests und ihre Sicherungs-Branches `pr-369/stand` und `pr-357/stand`; kein `claude/…`-Branch.
- Keine Entscheidung treffen, die der Plan nicht trägt: Das Ticket parkt mit `needs-info` und der Frage im Baubericht.
- Keine Regel lockern, um grün zu werden (Abschnitt „Wächter der Zielarchitektur“).
- Die Grundsätze des Produkts gelten für jedes Ticket: keine Hooks und keine Änderung an der Konfiguration der Agenten-Werkzeuge außer dem eigenen MCP-Eintrag auf Klick (ADR `0028`), nie zwei Schreiber in einer Session, Terminal-Sessions werden nur erweitert, jeder Anbieter bekommt dasselbe, Text der Oberfläche nur aus dem Katalog und ohne erklärende Sätze.

## Baubericht

Die Sitzung führt `.scratch/architecture/specs/baubericht.md` auf dem Umbau-Branch, ein Abschnitt je Meilenstein und je Ausgang:

- gebaute Tickets je Pull Request, mit Paket, Commit und Lauf der CI;
- Belege der Anforderungen dieses Meilensteins: erbracht oder offen, mit Stelle;
- Befunde des Wächters und was aus ihnen wurde;
- was `main` gebracht hat und was der Abgleich nachführen musste;
- was parkt, bei wem, und was daran hängt;
- Zahl der CI-Läufe und was lokal nicht lief;
- was für den Nutzer offen ist (Akte, Labels, Beschreibung, wenn `gh pr …` in der Cloud nicht geht).

Am Meilenstein steht dasselbe kurz im Gespräch.

## In #357 nachgeführt

Am 25. Dezember (Commit `56602db7a` auf `feature/app-rahmen-als-huelle`): Entscheidung 76 im Plan des Rahmens; „Wartet auf“ in den Tickets 21 (#351 in `main`), 29 (app-rahmen/134) und 53 (app-rahmen/121); Hinweise in 26 (erweiterungen/59), 34 (`viewSubjectSchema`) und 62 (erweiterungen/86); ein Satz in der Beschreibung.
