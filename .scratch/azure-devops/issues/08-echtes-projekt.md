---
stage: verify
---

# 08: Am echten Azure-DevOps-Projekt prüfen

**What to build:** Ein Mensch prüft Verbindung, Backlog, Pull Requests und CI an einer echten Organisation und gleicht die Fixtures ab.

**Type:** review

**Blocked by:** 05, 11

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 9, 30, 44

**Anforderungen:** A3, A4, A5, A6, A7, A9, A12

Der Nutzer hat den Umfang am 25.12.2026 eingegrenzt (Entscheidung 44): Geprüft wird hier unter Windows am Testprojekt. Der Rest steht in [16](16-nach-dem-merge-pruefen.md).

## Abnahmekriterien

- [x] Es gibt eine Organisation mit Projekt, Work Items, Pull Request und Pipeline zum Prüfen.
  - Prüfung: critical · Zugang ist vorhanden · manual
  - Beleg: manuell · Privates Testprojekt mit fünf Work Items, Pull Requests, Pflicht-Policy und Pipeline
- [x] Die Punkte unter „Am echten Dienst zu klären“ im Dossier sind beantwortet, soweit das Testprojekt es zulässt; der Rest steht in 16.
  - Prüfung: critical · Jeder Punkt hat eine Antwort · manual
- [x] Verbinden, Abrufen und Checks gelingen unter Windows mit echtem az.
  - Prüfung: critical · Ergebnis unter Comments · manual
- [x] Veröffentlichen, Kommentieren, Antworten, Beschreibung übertragen und Merge gelingen je einmal, und in Azure DevOps steht genau das, was gesendet wurde.
  - Prüfung: critical · Nachlesen über az, PR 336 wird vorher nicht gemergt · manual
- [x] Ein Merge mit veraltetem Commit und einer mit abgelehnter Pflicht-Policy werden abgelehnt.
  - Prüfung: critical · Der Ziel-Branch bleibt gleich · manual

## Comments

2026-12-24 · Es gibt jetzt ein privates Testprojekt mit Work Items, PR und Pipeline. Alle lesenden Vorgänge des Adapters liefen dort einmal unter Windows; ein fehlender PR meldete den falschen Grund und ist behoben.

2026-12-25 · Die Punkte im Dossier sind beantwortet, soweit das Testprojekt es zulässt (Abschnitt „Antworten vom echten Dienst“); keine Abweichung verlangt eine Änderung am Code. Offen sind dort das Verhalten ohne Leserecht, Markdown-Felder und eine Build-Policy.

2026-12-25 · Unter Windows gingen Kommentar, Antwort, Beschreibung, Entwurf anlegen und Merge einmal durch, die Ablehnungen auch (Tickets 10 und 11). Der Abgleich im Browser, macOS, der echte `git push` und der Nutzer für die Hypothese fehlen.

2026-12-25 · Der Nutzer kann keine weiteren Logins stellen. Ohne sie nicht prüfbar: der echte `git push` zu Azure DevOps und ein Konto ohne Leserecht. Es bleibt bei höchstens zwei Aufrufen von az zugleich; die langsameren Zeiten im letzten Lauf können an der Auslastung des Rechners liegen.

2026-12-25 · In der Dev-App unter Windows mit echtem az durchgegangen: verbinden, abbrechen, Backlog abrufen, Pull Requests abgleichen, zwei PRs mit Diskussion und Checks öffnen, trennen. Alles wie vorgesehen; ohne lokale Commits steht „Diff nicht verfügbar“ da, und die Freigabe ist gesperrt. „Commits holen“, Koppeln und Schreiben über die Oberfläche waren nicht Teil davon.

2026-12-25 · Auf `1f2be1e41` am Testprojekt mit echtem az wiederholt (Windows, über den Dienst im Hauptprozess, nicht über die Oberfläche). Über `az rest` nachgelesen:
- Kommentar und Antwort stehen je einmal da, Zeichen für Zeichen, vom bestätigten Konto; erneutes Senden legte nichts doppelt an. Die Beschreibung ist gleich und danach zurückgesetzt.
- Zwei Entwürfe angelegt und gemergt, einmal mit Squash, einmal als Merge mit verlorenen Antworten: je ein PR, Titel, Text und Autor gleich, Quell-Branch noch da.
- Fremdes Konto, veralteter Commit, falsches Ziel, Entwurf, fehlende Pflicht-Freigabe, geänderter Text und zu lange Texte lehnte Minimap ab, ohne etwas zu senden; `main` blieb gleich. Dass auch der Dienst einen veralteten Commit und eine fehlende Pflicht-Freigabe ablehnt, ist in Ticket 11 belegt.
