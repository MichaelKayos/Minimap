# 67: Der Kern ohne Fenster endet mit der Sitzung des Systems

**What to build:** Meldet sich der Nutzer unter Windows oder Linux ab oder fährt der Rechner herunter, endet der Kern aus `minimap serve` ohne Fenster auch bei laufender oder ungespeicherter Arbeit, ebenso, wenn der Nutzer den Dienst anhält, in dem er läuft. Er hält das System nicht auf und baut ab, soweit ihm Zeit bleibt.

**Type:** task

**Blocked by:** 33

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 256, 263, 284, 289

**Anforderungen:** A25

Meilenstein M3; das Ticket hält M2 nicht auf. macOS steht in [64](64-hinweis-wenn-der-kern-das-abmelden-am-mac-aufhaelt.md), weil dort ein Hinweis dazugehört (E274).

Stand `pr-369/agenten-zugriff-33`, aus dem Code gelesen, nicht erprobt:

- **Windows:** `query-session-end` und `session-end` meldet Electron nur an Fenstern (`src/main/adapters/electron/app-shell.ts`). Ohne Fenster erfährt der Kern nichts, das System beendet ihn hart, und die Datei der Tür bleibt liegen. Liegt ein Fenster im Tray, hält der Kern `query-session-end` ohne ein Wort an, sobald etwas offen ist (`src/main/app/quit-flow.ts`).
- **Linux:** SIGTERM ist eine Bitte, bei SIGHUP endet der Kern, sobald ihn nichts mehr hält (`src/main/app/serve-core.ts`). Was mit laufender Arbeit geschieht, hängt davon ab, wer das Signal bekommt:
  - **CLI und Kern zugleich**, der Regelfall, wenn systemd einen Dienst oder die ganze Sitzung beendet (Vorgabe `KillMode=control-group`): Die CLI reicht ihres als Zeile `stop` weiter (`src/main/app/minimap-serve.ts`), der Kern zählt zwei Bitten binnen fünf Sekunden und endet sofort, auch mit laufender Session.
  - **Nur der Kern:** Er läuft weiter, bis die Arbeit zu Ende ist oder das System ihn hart beendet.

Woran der Kern das Ende der Sitzung erkennt:

| System | Zeichen | Was der Kern tut |
| --- | --- | --- |
| Windows | `session-end` an einem Fenster, das nie erscheint und nur dafür da ist | sofort die Schritte des Beendens |
| Linux, Herunterfahren und Neustart | `shutdown` von Electrons `powerMonitor` (Linux und macOS; der Kern nutzt es nur unter Linux) | im Ereignis sofort `preventDefault()`, dann die Schritte des Beendens, danach beendet er sich selbst |
| Linux, Abmelden von der grafischen Oberfläche | Verliert der Prozess seine Anzeige, endet er; das ist zu messen | nichts Eigenes, solange die Messung es bestätigt |
| Linux, Ende einer SSH- oder Textsitzung | die Eingabe der CLI endet, SIGHUP | gilt als geschlossenes Terminal (Folgerung aus E256, E263): Laufende Arbeit hält ihn |
| Linux, als Dienst gestartet (systemd): der Rechner fährt herunter | wie oben `shutdown` von `powerMonitor`, vor dem Signal an den Dienst | wie oben (E284) |
| Linux, als Dienst gestartet: der Nutzer hält den Dienst an, oder er meldet sich ab und der Dienst endet damit | SIGTERM an einen Kern, den der Dienstverwalter gestartet hat: `SYSTEMD_EXEC_PID` nennt den Prozess der CLI; das ist zu messen | sofort die Schritte des Beendens, auch mit laufender Arbeit (E284, E289) |

Ohne `preventDefault()` schiebt Electron das Herunterfahren nicht auf (`node_modules/electron/electron.d.ts`, Ereignis `shutdown`); der Kern bekäme dann keine Zeit zum Abbauen. Wie lange der Aufschub reicht, begrenzt das System.

Außerhalb eines Dienstes bleibt ein einzelnes SIGTERM eine Bitte: Der Kern kann `kill` nicht vom Ende der Sitzung unterscheiden. `INVOCATION_ID` allein taugt nicht als Zeichen für einen Dienst: Ein Terminal, das selbst als Dienst läuft, vererbt die Variable an alles, was darin startet.

Was beim Anhalten mit den Sessions geschieht, bestimmt auch die Unit. In der Vorgabe `KillMode=control-group` schickt systemd SIGTERM an jeden Prozess der cgroup, also auch an die Sessions, die der Kern gestartet hat; `detached` gibt ihnen eine eigene Session von Unix, keine eigene cgroup. Eine Session, die auf SIGTERM endet, ist damit weg, ohne dass der Kern sie beendet hat. Mit `KillMode=mixed` oder `process` bekommt nur die CLI das Signal; der Kern beendet die Sessions dann selbst. Das folgt aus dem Handbuch (`systemd.kill`) und dem Code und ist nicht mit einer Unit erprobt.

## Abnahmekriterien

- [ ] Windows: Beendet das System die Sitzung, während der Kern ohne Fenster läuft, laufen sofort und ohne Rückfrage die Schritte des Beendens, auch mit laufender Session und mit ungespeicherter Änderung in einem Fenster im Tray. Reicht die Zeit, ist die Datei der Tür danach weg.
  - Prüfung: critical · Test des Ablaufs mit `session-end` aus dem Fake der Hülle, je Art von Arbeit; von Hand unter Windows: abmelden und herunterfahren mit laufender Session · manual
- [ ] Windows: Ist kein Fenster offen, hält der Kern `query-session-end` nie an, auch nicht mit laufender Arbeit. Mit offenem Fenster fragt die App wie bisher.
  - Prüfung: critical · Test je Fall: ohne Fenster, nur im Tray, offenes Fenster · manual
- [ ] Das Fenster, das nur dem Zeichen dient, entsteht nur im Kern aus `minimap serve` und nur unter Windows. Es erscheint nirgends, lädt keine Seite, hält den Kern nicht, zählt für `minimap stop`, Strg+C, `core.status` und das Beenden nach dem letzten Fenster nicht als Fenster und lässt die Operationen der Ansicht weiter `no-window` antworten.
  - Prüfung: critical · Test je genanntem Weg; Lauf am gebauten Paket unter Windows · manual
- [ ] Linux: Meldet das System das Herunterfahren oder den Neustart, ruft der Kern noch im Ereignis `preventDefault()` auf, führt sofort die Schritte des Beendens aus, auch mit laufender Arbeit, und beendet sich danach selbst. Reicht die Zeit, ist die Datei der Tür danach weg. Das gilt auch, wenn er als Dienst läuft. Unter macOS und Windows meldet er sich für dieses Ereignis nicht an. Gibt es den Dienst nicht, der es meldet (logind), startet der Kern trotzdem und bleibt bei seinem Verhalten auf SIGTERM.
  - Prüfung: critical · Test des Ablaufs mit dem Ereignis aus dem Fake der Hülle, auch mit einem Schritt, der warten lässt. Der Fake verhält sich wie Electron: Ohne `preventDefault()` im Ereignis fährt er sofort herunter, und der wartende Schritt kommt nicht zu Ende; der Test ist ohne den Aufruf rot. Start ohne System-Bus; von Hand unter Linux: herunterfahren mit laufender Session, einmal aus dem Terminal und einmal als Dienst gestartet · manual
- [ ] Linux: Nach dem Abmelden von der grafischen Oberfläche läuft kein Prozess des Kerns mehr, auch mit laufender Session. Die Messung steht unter `## Comments`. Bleibt der Kern dabei übrig, beendet er sich, sobald seine grafische Sitzung bei logind endet (Zustand `closing`).
  - Prüfung: critical · Messung von Hand unter X11 und Wayland; Test des Zusatzes, falls er nötig ist · manual
- [ ] Linux, als Dienst gestartet: Hält der Nutzer den Dienst an, oder endet der Dienst mit seiner Abmeldung, laufen beim ersten SIGTERM sofort die Schritte des Beendens, auch mit laufender Session und ungespeicherter Änderung (E284, E289), gleich ob das Signal die CLI, den Kern oder beide erreicht. Die Ausgabe nennt einmal, was dabei beendet wurde; Exitcode 0. Woran der Kern den Dienst erkennt, ist gemessen und steht unter `## Comments`. Ein Kern, der in einem Terminal gestartet wurde, gilt nie als Dienst, auch wenn das Terminal selbst einer ist. Trägt kein Zeichen, steht das dort und im ADR, und der Dienstverwalter beendet den Kern nach seiner Frist hart.
  - Prüfung: critical · Test an `serve-core` mit dem gemessenen Zeichen aus einem Fake: Signal an CLI, Kern, beide, je mit und ohne laufende Session; Gegenprobe ohne das Zeichen. Von Hand mit einer Unit von systemd, einmal `KillMode=control-group`, einmal `mixed`: `systemctl --user stop` und Abmelden, je mit laufender Session · manual
- [ ] Außerhalb eines Dienstes wirken SIGTERM, SIGHUP und das geschlossene Terminal wie in 33: Eine einzelne Bitte beendet laufende Arbeit nicht.
  - Prüfung: critical · Bestehende Tests zu `serve-core` laufen unverändert · manual
- [ ] Beendet das System den Kern hart, ist der nächste Start sauber: Er schreibt die liegen gebliebene Datei der Tür neu, und nichts wird von selbst fortgesetzt.
  - Prüfung: critical · E2E: Kern mit laufender Session hart beenden, neu starten · manual
- [ ] ADR `0059-kern-ohne-fenster-mit-lokaler-tuer` nennt je System, woran der Kern das Ende der Sitzung erkennt, was er dann tut und wo ihn das System hart beendet (E284), dazu das Verhalten als Dienst: beim Herunterfahren, beim Abmelden, beim Anhalten des Dienstes (E289), und dass systemd in der Vorgabe `KillMode=control-group` auch die Prozesse der Sessions beendet.
  - Prüfung: review · Nachtrag im Diff · manual

## Comments

- 2026-12-25: Angelegt nach der Prüfung von E284 (`abmelden-beendet-kern`). Das Verhalten beim Ende der Sitzung stand als Kriterium in 64, einem Ticket für macOS mit `needs-triage`, und war so nicht baubar. Folgerungen des Autors, nicht eigens gefragt: Das Ende einer SSH- oder Textsitzung zählt als geschlossenes Terminal, und ein einzelnes SIGTERM bleibt eine Bitte.
- 2026-12-25 (Prüfung, EIN336-1 und EIN336-2): Das vierte Kriterium verlangt jetzt `preventDefault()`, und der Fake prüft es; ohne den Aufruf schiebt Electron nicht auf. Neu sind die zwei Kriterien zum Dienst. Der alte Satz „wartet, bis das System ihn hart beendet“ stimmte im Regelfall nicht: Erreicht SIGTERM CLI und Kern zugleich, endet der gebaute Kern sofort. Beim Herunterfahren entspricht das E284, aber nur aus Versehen; ein angehaltener Dienst verlöre so nach E263 geschützte Arbeit. Kein Kriterium ist gelockert.
- 2026-12-25 (Nachprüfung zu EIN336-2): Zwei Berichtigungen.
  - Das Kriterium zum einzelnen SIGTERM ließ alle Tests zu `serve-core` unverändert; einer davon verlangt aber, dass die Zeile der CLI und ein Signal am Kern zusammen durchsetzen, also genau die doppelte Zustellung. Beides zugleich war nicht erfüllbar. Er darf darum den Weg seiner zweiten Bitte ändern. Seine Aussage, dass die zweite Bitte nicht auf die Prüfung der ersten wartet, bleibt, und zweimal derselbe Weg setzt weiter durch (A25).
  - „Laufende Arbeit hält ihn“ versprach beim Anhalten eines Dienstes mehr, als der Kern leisten kann: systemd beendet in der Vorgabe auch die Prozesse der Sessions. Das Kriterium verlangt jetzt, was am Kern liegt, und die Prüfung von Hand nennt den `KillMode`. Was der Kern dafür tun muss, ist gleich geblieben.
- 2026-12-25: Der Nutzer hat die offene Frage beantwortet (`kern-als-dienst`; „ja, beide Empfehlungen annehmen“ im Chat): Wer den Dienst anhält, beendet Minimap auch bei laufender Arbeit (E289). Damit entfällt das Kriterium, nach dem ein doppelt zugestelltes SIGTERM als eine Bitte zählt: Es hielt nur bis zur Antwort das Engere fest. An seiner Stelle verlangt ein Kriterium das geordnete Ende beim ersten Signal, für Anhalten und Abmelden zusammen. Der Test in `serve-core.busy.test.ts` bleibt dadurch unverändert. Dass `SYSTEMD_EXEC_PID` als Zeichen trägt, ist ein Vorschlag aus dem Handbuch, nicht erprobt.
- 2026-12-25 (Hinweise des Reviews für den Bau, kein Befund): `SYSTEMD_EXEC_PID` nennt laut Handbuch (`systemd.exec`, ab Version 248) den Prozess aus `ExecStart=`. Vergleichen muss darum die CLI mit ihrer eigenen PID, nicht der Kern, und es ihm sagen. Startet die Unit ein Shell-Skript ohne `exec`, trägt das Zeichen nicht; vor 248 fehlt es. Mit einer echten Unit hat es noch niemand gemessen.
