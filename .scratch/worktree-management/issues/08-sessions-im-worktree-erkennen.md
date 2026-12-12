---
stage: verify
---

# 08: Sessions im Worktree erkennen und auf der Karte zeigen

**What to build:** Minimap ordnet Sessions, deren Startordner ein Worktree des Ordners ist, über `git worktree list` dem Ordner zu, egal wo er liegt, und zeigt auf der Session-Karte den Namen des Worktrees, in der Kopfzeile auch seinen Zustand.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Besitzer“ und „Anzeige und Verwaltung“.

## Abnahmekriterien

- [x] Sessions in Worktrees außerhalb des Ordners (etwa `<Ordnername>.worktrees/x`) erscheinen im Ordner; Sessions in `.claude/worktrees/x` werden als Worktree erkannt statt als einfache Session.
- [x] Der Besitzer (Ticket, Feature, keiner) ergibt sich aus dem Branch-Namen; was sich nicht ableiten lässt, steht lokal im Benutzerdatenordner je Ordner.
- [x] Session-Karte: nur der Name des Worktrees mit Zeichen, in der Zeile der Angaben direkt nach dem Status; ohne Worktree bleibt die Stelle leer. Die Fußzeile (Herkunft, Subagents, Ticket) bleibt unverändert (Q27).
- [x] Kopfzeile der Session: Name, Zustand als Wort (sauber, ungespeicherte Änderungen, n Commits voraus, zusammengeführt, fehlt) und Branch.
- [x] Der Zustand wird aktualisiert, ohne die Oberfläche zu blockieren; wie oft, steht im Kommentar dieses Tickets.
- [x] Unit-Tests für Zuordnung, Besitzer aus dem Branch-Namen und Zustand.
- [x] Im E2E antwortet das Ersatzteil für `git` mit aufgezeichneten Ausgaben, damit Worktrees dort sichtbar werden (aus 03 hierher verschoben: Im E2E läuft heute jeder `git`-Aufruf ins Leere, und vor 08 nutzt niemand die Befehle).

## Comments

**2026-12-10 (aus dem Review von 03):**

- `gitAvailability` sagt „missing“ auch, wenn der Hauptordner fehlt (Start mit fehlendem `cwd` scheitert wie ein fehlendes `git`): Ordner vorher prüfen.
- `rev-parse --verify HEAD` gibt auch in Unterordnern und in verknüpften Worktrees „present“: sicherstellen, dass `repo` der Hauptordner ist (etwa erster Eintrag von `worktree list`).
- „fehlt“ kommt aus der Prüfung des Ordners, nicht aus der Liste: Ein gesperrter Worktree ohne Ordner ist nicht `prunable`.
- `isMerged` ist auch bei einem Branch ohne Commits wahr; Squash-Merges erkennt es nicht.
- Die Typen `GitAvailability` und `WorktreeEntry` sind noch nicht exportiert (fallow); beim ersten Nutzer exportieren.

**2026-12-10 (Umsetzung):** Commits `4881f66b`..`9c2eaab8` auf `feature/worktree-management-03-git-zugang`.

- **Wie oft:** Je Fenster einer Umgebung sieht Minimap nach den Worktrees (`poll` wie in ADR 0017): fünf Sekunden nach dem Ende des vorigen Nachsehens, ohne Änderung seltener (zehn, dann zwanzig Sekunden); sofort, wenn sich die Startordner der Sessions der Umgebung ändern. Je Nachsehen ein `git worktree list`; `git status` nur für Worktrees, in denen eine Session der Umgebung arbeitet; `git rev-list --count` nur, wenn sich der Commit des Worktrees oder der Basis bewegt hat. Ob der Ordner fehlt, sagt das Dateisystem. Ohne nutzbares Git prüft Minimap alle 60 s erneut; ist der Ordner nicht der Hauptordner (Unterordner oder selbst ein Worktree), sieht es gar nicht nach. Alles läuft im Hauptprozess; die Oberfläche bekommt nur Änderungen.
- **Besitzer:** `minimap/<feature>/<nn[-slug]>` Ticket, `minimap/<feature>` Feature, `minimap/session-<kurz>` keiner; sonst der lokal gespeicherte Besitzer (`userData/worktrees.json`), sonst keiner.
- **Zustand:** fehlt (Ordner) vor ungespeicherten Änderungen vor „n Commits voraus“ vor „zusammengeführt“ vor sauber. „Zusammengeführt“ heißt: 0 Commits voraus, nachdem Minimap auf diesem Pfad und Branch schon Commits gesehen hat. Grenzen: Squash-Merges bleiben „n Commits voraus“; ein Branch, der zusammengeführt wurde, bevor Minimap ihn voraus sah, zeigt „sauber“. Scheitert `git`, steht kein Zustand da.
- **Anhängen:** Starts und Anhängen zählen die Worktrees der Umgebung mit, damit nie zwei Prozesse in eine Session schreiben (Review, P0).
- **Für später:** 04 schreibt Besitzer und Basis in den Speicher und übergibt beim Start im neuen Worktree dessen Ordner an die Prüfung beim Anhängen. 09 braucht Zustände für alle Worktrees (heute nur für solche mit Session). Die Startseite zählt ohne offenes Fenster weiter nur nach dem Ordnerpfad.

Ergebnisse auf `9c2eaab8`:

- `npm run check`: 6028 bestanden, 29 übersprungen, 1 gescheitert (`branch-watch.test.ts` „liest nach dem Beenden nichts mehr“, Zeitgrenze unter Last; Datei von dieser Änderung unberührt, allein dreimal bestanden). Build, Budget und Qualität danach grün.
- `npm run quality:change -- --base 6adeb171`: ohne Fund.
- E2E mit Ersatzteilen: erster Lauf 145 bestanden, 2 gescheitert (07 „attach endet vor dem ersten Bild“, 14 „Anordnung je Umgebung merken“); zweiter voller Lauf 147 von 147.
- Nicht im Bild geprüft: Kopfzeile und Kachel bei schmalen Breiten (jsdom misst keine Container-Abfragen).

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
