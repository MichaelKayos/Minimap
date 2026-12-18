---
stage: verify
---

# 04: Einrichtungs-Session prüft Tickets strenger als das Format

**Früher:** `app-rahmen/25`

**What to build:** Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer.

**Type:** bug

**Blocked by:** 02

**Status:** ready-for-agent

## Was passiert

Der Auftrag `init-session` verlangt für jedes Ticket `# NN: Title` und `**Status:**`, `docs/agents/issue-tracker.md` erlaubt für Wayfinding-Tickets aber auch `Status:` ohne Fettdruck und eine Überschrift ohne Nummer. Im Testlauf meldet die Prüfung darum 17 ältere Tickets als fehlerhaft: app-rahmen/01, dateien/01, sessions/01–09, architecture/01, infrastructure/01, architecture/02, architecture/03 und terminal/01–02.

## Was passieren sollte

Das Format verlangt für jedes Ticket, auch für Wayfinding-Tickets, die Überschrift `# NN: Titel` und die Zeilen `**Type:**` und `**Status:**` im Fettdruck. `description` im Frontmatter bleibt für Wayfinding-Tickets erlaubt. Die 17 Tickets werden angepasst, der Auftrag bleibt streng.

## Abnahmekriterien

- [x] `init-session` (de und en) und `issue-tracker.md` (Repo und Vorlagen) stimmen überein.
- [x] Der Abschnitt „Wayfinding operations“ in `issue-tracker.md` (Repo und Vorlagen) schreibt `**Status:**` und `**Type:**`, auch beim Beanspruchen und Auflösen.
- [x] Die 17 Tickets haben `# NN: Titel`, `**Type:**` und `**Status:**`; Inhalt, `description` und `**Früher:**` bleiben.
- [x] Das Board zeigt die 17 Tickets mit Titel, Typ und Status wie vorher.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: entschieden, das Format gilt überall (`# NN:` und Fettdruck), die alten Tickets werden angepasst. Es sind 17, nicht 16: app-rahmen/01, dateien/01, sessions/01–09, architecture/01, infrastructure/01, architecture/02, architecture/03, terminal/01–02. Typ bleibt `bug`, ein eigener Test ist hier nicht nötig: Es ändern sich Doku, Vorlagen und Tickets, kein Code.
- Umgesetzt 2026-12-08: Die 17 Tickets haben jetzt `# NN: Titel` und fette Zeilen `**Type:**`, `**Status:**`, `**Blocked by:**`, je als eigener Absatz wie im Format; eine leere `Blocked by:`-Zeile ist weggefallen (das Format lässt sie dann weg). `Map:`, `description` und `**Früher:**` sind geblieben.
- Board: Vor und nach der Änderung mit `readTicket` gelesen (temporärer Vitest-Lauf); Titel, Typ, Status, Abhängigkeiten, Beschreibung, Kriterien und Abschnitte sind bei allen 17 gleich. Nicht in der Oberfläche angesehen.
- `issue-tracker.md` (Repo, Vorlagen de und en): `# NN: Titel` gilt ausdrücklich auch für Wayfinding-Tickets, eine neue Zeile nennt die fetten Tracker-Zeilen, und „Wayfinding operations“ schreibt `**Type:**`, `**Status:** claimed`/`resolved` und `**Blocked by:**`. `init-session` (de, en) verlangt dasselbe und verweist auf `issue-tracker.md`.
- Die Versionen der Vorlagen bleiben 1, wie bei den übrigen Änderungen auf diesem Branch: Die Einrichtung ist noch nicht ausgeliefert.
- Offen außerhalb des Repos: Der Skill `/wayfinder` schreibt seine Zeilen womöglich weiter ohne Fettdruck. Das Board liest beides; die Einrichtungs-Session würde solche Tickets aber wieder melden.

