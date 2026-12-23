---
name: pr-report
description: Generate a read-only static website from the current GitHub PR backlog with priorities, progress, assignees and filters. Use for PR-Bericht, backlog snapshots, downloadable HTML or explicitly publishing the report to GitHub Pages.
---

# PR-Bericht

`/pr-report` erzeugt eine Momentaufnahme der offenen GitHub-PRs inklusive Entwürfen. Lokale Notizen, Beschreibungen, Kommentare und Tickets bleiben privat. Für Änderungen am Backlog ist `triage-prs` zuständig.

## Lokal

Im Projekt mit Node aus `.nvmrc`, installierten Abhängigkeiten und angemeldeter GitHub CLI ausführen.

```bash
node --test .claude/skills/pr-report/report.test.mjs
node .claude/skills/pr-report/report.mjs
```

Prüfe den erfolgreichen Abschluss und öffne `dist/pr-report/index.html`. Gib den Pfad, den Stand in UTC und die Zahl der offenen PRs an. Bei Fehlern keine frühere Datei als neuen Bericht ausgeben. Die Seite funktioniert offline, nur die Links zu GitHub benötigen eine Verbindung.

Sortierung nach P0 bis P3, dann ungeklärte Prioritäten. Die Balken zeigen die Position der Stufe aus dem Label `stage:…`. Eine fehlende oder widersprüchliche Stufe bleibt ungeklärt. `done` zählt nur bei einem unblockierten PR im Review außerhalb des Entwurfs als merge-bereit.

## GitHub Actions

`/pr-report --artifact` startet `gh workflow run pr-report.yml --ref main -f publish=false`. Warte auf den zugehörigen Lauf und verlinke sein Artefakt `pr-report`. Der Nutzer kann die HTML-Datei nach dem Entpacken direkt öffnen.

`/pr-report --publish` setzt einen ausdrücklichen Veröffentlichungsauftrag voraus. Die Veröffentlichung ersetzt die Projektwebsite. Prüfe Zielrepository, Standardbranch und bestehende Pages-Nutzung. Bei einer anderen bestehenden Website erst den Konflikt klären. Ist Pages nicht für GitHub Actions eingerichtet, liefere das Artefakt und nenne die fehlende Einstellung unter Settings → Pages → Source. Ändere keine Repository-Einstellungen.

Nur zum beauftragten Veröffentlichen auf dem Standardbranch `gh workflow run pr-report.yml --ref main -f publish=true` ausführen. Verfolge den konkreten Lauf, prüfe den erfolgreichen Deployment-Job und den Zeitstempel auf der gemeldeten Pages-URL. Bei ausstehender Freigabe oder Fehler den tatsächlichen Stand und den Link zum Lauf melden. Keine PRs, Labels, Zuweisungen oder Notizen ändern.
