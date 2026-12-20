# Routinen als Markdown-Dateien in `.minimap/routines/`

20. Dezember 2026 · Beschlossen. Grilling mit dem Nutzer, Entscheidungen D1–D11 in [`.scratch/routinen/spec.md`](../../.scratch/routinen/spec.md). Nichts gebaut.

## Anlass

Projekte haben wiederkehrende Pflichten: Abhängigkeiten aktualisieren, Lizenzen prüfen, Backups testen. Wer dafür zuständig ist, wie oft sie anstehen und wann sie zuletzt erledigt wurden, steht heute nirgends im Projekt. Minimap kennt zwei nahe Begriffe, die beide nicht passen: Workflows mit Zeitplan-Auslöser laufen von selbst, ohne dass jemand sie verantwortet; der Autopilot setzt Tickets um, die einmal entstehen und dann geschlossen werden.

## Entscheidung

Eine **Routine** ist eine wiederkehrende Pflicht mit einem Zuständigen. Jede Routine ist eine Datei `.minimap/routines/<id>.md`, Markdown mit Frontmatter, committet mit dem Repository wie die Agentenprofile unter `.minimap/agents/`.

- **Eigene Dateifamilie.** Frontmatter `schema_version: 1`, `title`, `assignee` (`human:<id>` oder `agent:<id>`), `every` (Zahl mit `d`, `w`, `m`, `y`), `starts`, `last_done`, `last_done_by`, optional `workflow` oder `template`, `paused`. Der Text sind die Schritte als Checkliste. Gelesen mit Valibot je Feld; eine Datei, die nicht passt, bleibt mit ihrem Grund sichtbar (*ungültig*), nie still verworfen. Der Ordner wird beobachtet; Lesen und Schreiben folgen dem Muster der Agentenprofile (`src/shared/agent-profiles/`, `src/main/agent-profiles/`).
- **Schreiben nur nach Diff, gegen den gelesenen Stand.** „Erledigt“, Neuzuweisen und Anlegen zeigen den Diff und schreiben erst auf Klick, mit `expect` am Port (`files.update` in `src/main/ports/environment-files.ts`), wie bei Minimaps Einträgen in Projektdateien ([ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md)) und bei `ENVIRONMENT.md` ([ADR 0038](0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)). Minimap committet nicht; die Änderung reist mit dem nächsten Commit.
- **Kein Workflow.** Eine Routine läuft nie von selbst, auch nicht mit einem Agenten als Zuständigem. Sie nennt höchstens einen Workflow oder eine Session-Vorlage, die eine Person mit einem Klick startet. Was von selbst laufen soll, ist ein Workflow mit Zeitplan.
- **Nur die letzte Erledigung.** Die Datei hält `last_done` und `last_done_by`, sonst nichts. Fälligkeit ist `last_done + every`, ohne Erledigung `starts`.
- **Zustand als Wort**, aus der Datei und dem heutigen Datum berechnet, nie gespeichert: *fällig*, *überfällig*, *erledigt*, *pausiert*, *ungültig*; für eine noch nicht begonnene Routine ist *geplant* vorgeschlagen (V3 der Spec).

## Warum nicht als Workflow

Ein Workflow beschreibt, *was* abläuft, und sein Zeitplan startet ihn ohne Menschen. Eine Routine beschreibt, *wer* etwas verantwortet und *wann* es wieder dran ist. Beides in eine Datei zu legen, hätte Workflows ein Feld für Zuständige und einen Zustand „erledigt von Hand“ gegeben, und ein Zeitplan hätte plötzlich Arbeit angestoßen, die eine Person abnehmen soll. Getrennt bleibt jedes einfach: Die Routine verweist auf einen Workflow, wenn einer hilft, und der Workflow weiß nichts von ihr.

## Warum nur die letzte Erledigung

Ein Verlauf in der Datei wüchse mit jeder Erledigung und brächte bei jedem „Erledigt“ zweier Personen einen Konflikt im Merge. Die Fälligkeit braucht nur das letzte Datum. Wer wann zuvor erledigt hat, steht in der Git-Historie der Datei, ohne dass Minimap ein zweites Protokoll führt. Ein Verlauf in den App-Daten des Rechners sähe das Team nicht.

## Folgen

- Routinen sind ohne Minimap lesbar und mit jedem Editor zu pflegen; Agenten lesen sie wie jede Datei des Projekts.
- Wer „ich“ ist, bestimmt die Zuordnung je Rechner der Kontakte; bis die gebaut sind, zählt jede Routine als eigene.
- Zwei Personen, die dieselbe Routine am selben Tag erledigen, ändern dieselben zwei Zeilen; Git zeigt den Konflikt, Minimap löst ihn nicht.
- Ausgeschlossen: Routinen, die von selbst starten; ein Verlauf der Erledigungen außerhalb von Git; Schreiben ohne Diff oder gegen einen anderen als den gelesenen Stand; Commit durch Minimap; Anfragen oder Zustimmung beim Neuzuweisen.
- Offen: was `last_done_by` ohne Kontakte enthält (vorgeschlagen `human:owner`, in einem geteilten Repository mehrdeutig; V7 der Spec); ob ein Agent „erledigt“ über die Agenten-API melden darf, hängt an deren Anwendungsfällen mit Wirkung (ADR 0034 auf dem Branch `feature/agenten-zugriff`).
