# 65: Host-Dienste `windows`, `settings` und `system` für harness-details und worktrees

**What to build:** Drei weitere Host-Dienste: `windows` nennt die Fenster und ihre Umgebungen, `settings` liest, setzt und beobachtet die eigenen Einstellungen einer Erweiterung, `system` öffnet die Dialoge des Systems. Zwei Erweiterungen verlieren damit ihre technischen Einträge; die des Systemmonitors entfernt vorher die zweite Probe (E218).

**Type:** task

**Blocked by:** 57, 94, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 163, 214, 218, 231, 233

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (4 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `harness-details`: `settings`, `registry`; `worktrees`: `registry`, `system`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Die Einstellungen von `harness-details` sind seit 94 Definitionen der Schicht; hier fällt nur das Glied.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `windows` nennt die Fenster einer Umgebung und das Fenster mit Fokus. `shown(page)` und `environmentOf(page)` gibt es seit der zweiten Probe (E218); ein Fenster nach vorn holt der Dienst nicht (E231); dieses Ticket ergänzt den Rest der Signatur aus Abschnitt 3 der Einordnung. Den Dienst bekommen nur Kern-Erweiterungen; Nutzer-Plugins behalten `environment.active()` (E137, E163). Das Fenster eines Terminals holt `sessions.showTerminal` nach vorn (sessions/95).
  - Prüfung: standard · Typtest; Test mit zwei Fenstern und zwei Umgebungen · manual
- [ ] `settings` kennt `get`, `set` und `watch` und erreicht nur die Schlüssel der eigenen Erweiterung; ein fremder Schlüssel antwortet `not-allowed`. Der Dienst ruft die Einstellungsschicht und hält keine eigene Ablage. Eine Einstellung, die Rechte trägt, liest die Erweiterung am Dienst, schreibt sie dort aber nicht: `set` antwortet mit einem geschlossenen Grund, geschrieben wird sie über die Operation `settings.set` mit dem Aufrufer der Anfrage (E88, E214). Zwei Werte schreibt auch `settings.set` nicht: den Entwicklungsordner (E213) und die Rolle der Inbox (E233).
  - Prüfung: critical · Test mit eigenem und fremdem Schlüssel; Ereignis bei `watch`; Test: `set` auf einen Schlüssel, der Rechte trägt, wird abgewiesen · manual
- [ ] `system` zeigt Meldung, Ordner-, Datei- und Speicherdialog und öffnet einen Eintrag einer Wurzel im System (`openPath`). Den Dienst bekommen vorerst nur Kern-Erweiterungen (E163). Ohne Seite (`page` ist `null`) gilt eine Meldung als abgelehnt.
  - Prüfung: standard · Typtest; Test mit dem Fake des Ports, mit und ohne Seite · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `harness-details`, `worktrees`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
