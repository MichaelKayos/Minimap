# Übergabe an den Autopiloten über Label und Referenz auf GitHub

25. Dezember 2026 · Vorgeschlagen. Plan: [Von der Idee zum Backlog](../../.scratch/remote-control/specs/idee-bis-pr.md), Tickets remote-control/22 bis 25. Ausnahme zu [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md) („Minimap pusht nie“, „Sonst holt Minimap weiter nie“) und [ADR 0036](0036-ideen-und-pull-requests-in-markdown.md) („kein Abruf im Hintergrund“).

**Ausgangslage.** Der Nutzer klärt Ideen auf einem Rechner und will sie auf einem anderen vom Autopiloten abarbeiten lassen; den Fortschritt verfolgt er im Backlog aus GitHub. Der Autopilot nahm bisher nur Tickets aus dem offenen Ordner, und sein Anspruch auf dem Remote schloss ein Rennen zweier Rechner nicht aus.

**Entscheidung.**

- **Übergeben ist ein Label am Draft-PR.** `autopilot` sagt: Ein Rechner soll alle offenen Tickets dieses Pull Requests bauen. `autopilot:running` und `autopilot:question` nennen den Stand. Es zählt nur ein Label, das jemand mit Schreibrecht gesetzt hat; Pull Requests aus Forks startet Minimap nie.
- **Der Anspruch ist eine Referenz.** `refs/minimap/claims/pr-<Nummer>` legt GitHub nur einmal an, also gewinnt genau ein Rechner. Danach liest er das Label noch einmal und löst den Anspruch, wenn es fehlt. Es ist dieselbe Referenz wie in [ADR 0052](0052-ein-rechner-beansprucht-einen-pull-request.md): Ein Autopilot aus einem Workflow und eine Übergabe arbeiten so nie am selben Pull Request.
- **Zurücknehmen entfernt erst das Label und liest dann den Anspruch.** Kam der gerade dazu, setzt Minimap das Label wieder und sagt es.
- **Minimap pusht den Entwurf einer Idee selbst**, nach „Draft-PR anlegen“ und danach bei jeder Änderung: nur Plan und Tickets der Idee, nur in ihren eigenen Branch, nie mit `--force`. Hat der Autopilot den Pull Request, ruht das. Alles andere pushen weiter die Sessions.
- **Holen beim Antworten.** Beantwortet der Nutzer am Handy eine Frage des Autopiloten, holt Minimap den Branch des Pull Requests und spult dessen Worktree vor, auch einen des Nutzers und auch bei ausgeschaltetem Autopiloten. Nur vorspulen; sonst beginnt nichts.
- **Abgleich, solange jemand hinsieht.** Zeigt ein Handy das Backlog, liest der Rechner die offenen Pull Requests von GitHub, höchstens alle 25 Sekunden. Das Ergebnis bleibt im Speicher.

**Warum.** Beide Rechner sehen GitHub ohnehin, ein eigener Dienst dazwischen entfällt. Ein Label ist dort für alle lesbar und von Hand änderbar. Es allein taugt nicht als Sperre, weil zwei Rechner es gleichzeitig setzen könnten; eine Referenz lässt sich nur einmal anlegen.

**Verworfen.**

- **Anspruch über Label oder Zuweisung:** beides gelingt zweimal.
- **Anspruch über den Remote-Branch wie in ADR 0029:** Der Branch besteht schon, bevor jemand anfängt.
- **Antworten als Kommentar auf GitHub:** Die Frage steht im Ticket, die Antwort gehört daneben.

**Folgen.**

- Ein Rechner, der mitten in der Arbeit ausfällt, hält seinen Anspruch, bis er weitermacht oder jemand die Referenz löscht.
- Für Tickets aus dem offenen Ordner gilt ADR 0029 unverändert. Wer dieselben Tickets in die Auslöserspalte legt und ihren Pull Request mit `autopilot` versieht, lässt sie zweimal bauen.
