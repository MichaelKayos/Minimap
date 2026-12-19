# Der Autopilot holt und spult vor

Entschieden im Grilling vom 19. Dezember 2026 (Q85–Q112, hier Q88, Q89, Q90, Q94, Q100, Q101, Q107, Q108) für den Bereich [Always on Agents](../../.scratch/always-on-agents/spec.md), Plan [Autopilot über Rechner hinweg](../../.scratch/always-on-agents/specs/rechneruebergreifend.md). Ausnahme zu [ADR 0017](0017-git-status-in-der-statusleiste.md), [ADR 0022](0022-git-leiste-liest-und-schreibt.md) und [ADR 0025](0025-manuell-committen-und-pushen.md) („kein Fetch“); [ADR 0016](0016-git-nur-fuer-worktrees.md) („kein Push“) gilt weiter.

**Ausgangslage.** Minimap holt nie selbst aus dem Netz; voraus und zurück gelten gegenüber dem letzten Fetch des Nutzers. Der Autopilot liest Tickets aus dem Hauptordner und legt Worktrees vom lokalen `HEAD` an (always-on-agents Q6). Wer Tickets auf einem Rechner schreibt und pusht und sie auf einem anderen umsetzen lassen will, müsste dort von Hand holen und vorspulen. Zwei Rechner sehen außerdem nicht, welches Ticket der andere schon beansprucht hat: Der Anspruch ist der lokale Worktree (Q12).

**Entscheidung.**

- **Holen nur für den Autopilot.** Solange der Autopilot an ist, holt Minimap den Upstream des ausgecheckten Branches (`git fetch` des Remotes dieses Upstreams): im lokal eingestellten Intervall (ab Werk aus) und vor jedem Abholen eines Tickets. Sonst holt Minimap weiter nie.
- **Nur Vorspulen.** Nach dem Holen spult Minimap den Hauptordner vor (`merge --ff-only` auf den Upstream), nur wenn er sauber ist. Kein Merge, kein Rebase, kein Stash, kein Branchwechsel. Geht es nicht, bleibt der Ordner, wie er ist, und der Grund steht als Wort im Dialog (*auseinandergelaufen*, *ungespeicherte Änderungen*).
- **Eigene Worktrees ebenso.** Autopilot-Worktrees spult Minimap auf ihren Remote-Branch vor, nur wenn sie sauber sind (Nacharbeit nach einem Review, Q100). Worktrees des Nutzers fasst es nicht an.
- **Ohne Holen kein Abholen.** Scheitert das Holen vor dem Abholen, startet der Wächter nichts (*offline*).
- **Der Remote-Branch ist ein fremder Anspruch.** Ein Ticket, dessen Branch `minimap/<feature>/<nn-slug>` auf dem Remote liegt, ohne lokalen Worktree und nicht in den ausgecheckten Branch gemergt, gilt als *auf anderem Rechner* und wird nicht abgeholt. Gelesen wird `refs/remotes/…` nach dem Holen, kein `ls-remote` je Ticket.
- **Pushen tut der Orchestrator.** Minimap pusht nie. Die Vorlagen des Autopilots lassen die Session ihren Branch als ersten Schritt pushen (Anspruch) und am Ende einen Draft-PR öffnen. Das ist Arbeit einer Session, die der Nutzer mit dem Autopilot eingeschaltet hat, wie jede andere Session, die pusht.
- **Aufräumen nur auf Wunsch.** Mit der lokalen Einstellung „Gemergte Worktrees entfernen“ (ab Werk aus) entfernt der Wächter nach dem Holen eigene, saubere, gemergte Autopilot-Worktrees nach den Regeln von ADR 0016.

**Warum.** Der Autopilot arbeitet ohne Nutzer; ein Stand, der nur durch Handarbeit ankommt, macht ihn auf einem zweiten Rechner nutzlos. Vorspulen kann keine Arbeit kosten: Es ändert den Ordner nur, wenn nichts Lokales im Weg ist, und lässt sonst alles stehen. Pushen bleibt bei der Session, weil Minimap dafür Ziel und Inhalt verantworten müsste.

**Verworfen.**

- **Pull mit Merge oder Rebase:** kann Konflikte erzeugen, die niemand sieht.
- **Lesen direkt aus `origin/<branch>` ohne Vorspulen:** Worktrees und Blocker-Regel (Q50) arbeiten mit dem Hauptordner; eine zweite Wahrheit daneben.
- **Anspruch über eine Datei im Repo oder eine Sperre auf dem Remote:** braucht einen Push von Minimap.
- **Rechner einem Feature fest zuordnen** (`autopilot: "<Rechner>"`): deterministisch, aber Planungsarbeit für den Nutzer; als spätere Ergänzung möglich.

**Folgen.**

- ADR 0017, 0022 und 0025 bekommen je einen Verweis auf diese Ausnahme; `PRODUCT.md` („no fetch in the background“) nennt sie.
- Der Git-Port bekommt benannte Operationen für Holen, Vorspulen und das Lesen von Remote-Branches; kein freier Git-Befehl.
- Ein Rennen zweier Rechner im selben Augenblick bleibt möglich; das Ergebnis sind zwei PRs für ein Ticket, nichts geht verloren.
