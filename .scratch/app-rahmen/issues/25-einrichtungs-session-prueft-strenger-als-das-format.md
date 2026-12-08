# 25: Einrichtungs-Session prüft Tickets strenger als das Format

**What to build:** Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer.

**Type:** bug

**Blocked by:** 23

**Status:** ready-for-agent

## Was passiert

Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer. Im Testlauf meldet die Prüfung darum 17 ältere Tickets als fehlerhaft: app-rahmen/01, dateien/01, sessions/01–09, technik/01–04 und terminal/01–02.

## Was passieren sollte

Das Format verlangt für jedes Ticket, auch für Wayfinding-Tickets, die Überschrift `# NN: Titel` und die Zeilen `**Type:**` und `**Status:**` im Fettdruck. `description` im Frontmatter bleibt für Wayfinding-Tickets erlaubt. Die 17 Tickets werden angepasst, der Auftrag bleibt streng.

## Abnahmekriterien

- [ ] `init-session` (de und en) und `issue-tracker.md` (Repo und Vorlagen) stimmen überein.
- [ ] Der Abschnitt „Wayfinding operations“ in `issue-tracker.md` (Repo und Vorlagen) schreibt `**Status:**` und `**Type:**`, auch beim Beanspruchen und Auflösen.
- [ ] Die 17 Tickets haben `# NN: Titel`, `**Type:**` und `**Status:**`; Inhalt, `description` und `**Früher:**` bleiben.
- [ ] Das Board zeigt die 17 Tickets mit Titel, Typ und Status wie vorher.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: entschieden, das Format gilt überall (`# NN:` und Fettdruck), die alten Tickets werden angepasst. Es sind 17, nicht 16: app-rahmen/01, dateien/01, sessions/01–09, technik/01–04, terminal/01–02. Typ bleibt `bug`, ein eigener Test ist hier nicht nötig: Es ändern sich Doku, Vorlagen und Tickets, kein Code.
