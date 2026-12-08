# 25: Einrichtungs-Session prüft Tickets strenger als das Format

**What to build:** Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer.

**Type:** bug

**Blocked by:** 23

**Status:** needs-triage

## Was passiert

Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer. Im Testlauf meldet die Prüfung darum 16 ältere Tickets als fehlerhaft: app-rahmen/01, dateien/01, sessions/01–09, technik/01–04 und terminal/01–02.

## Was passieren sollte

Auftrag und Format sagen dasselbe. Entweder nimmt der Auftrag das Wayfinding-Format an, oder das Format verlangt `# NN:` überall und die 16 Tickets werden angepasst.

## Abnahmekriterien

- [ ] Entschieden, welche Seite gilt; die Entscheidung steht unter Comments.
- [ ] `init-session` (de und en) und `issue-tracker.md` (Repo und Vorlagen) stimmen überein.
- [ ] Die 16 Tickets passen zum entschiedenen Format.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
