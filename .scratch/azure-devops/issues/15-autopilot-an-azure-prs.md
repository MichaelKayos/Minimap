# 15: Fastlane, Anspruch und regelmäßiges Lesen bei Azure-PRs

**What to build:** Ein Pull Request aus Azure DevOps kann in die Fastlane, zeigt den Anspruch eines Rechners und löst Autopiloten aus, wie einer aus GitHub.

**Type:** task

**Blocked by:** 08

**Status:** needs-triage

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 26, 43 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md), Nachtrag vom 25. Dezember 2026 · [ADR 0050](../../../docs/adr/0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md) · [ADR 0052](../../../docs/adr/0052-ein-rechner-beansprucht-einen-pull-request.md)

**Anforderungen:** A7, A10, A12

Regelmäßiges Lesen (`watched`), Anspruch (`claims`) und Fastlane (`fastlane`) stehen nur in `GitHubClient`. An einem Azure-PR fehlen Schalter und Anzeige, und Autopiloten starten dort nicht. Das widerspricht A12. Gebaut wird nach dem Pull Request, der Azure DevOps einführt.

Reihenfolge: Ein Autopilot darf an einem Azure-PR erst starten, wenn der Anspruch dort gilt; sonst arbeiten zwei Rechner am selben PR.

## Vor dem Bau zu entscheiden

- Regelmäßiges Lesen ohne Klick widerspricht A10. Gilt die Ausnahme aus ADR 0050 auch für Azure DevOps, mit demselben Takt?
- Der Anspruch schreibt ohne Rückfrage zum Dienst; A7 und die feste Liste in ADR 0058 erlauben das nicht. Darf Minimap dort die Referenz `refs/minimap/claims/pr-<Nummer>` von selbst anlegen und löschen?

## Zuerst am Testprojekt zu klären

- Nimmt Azure DevOps eine Referenz unter `refs/minimap/` an, legt sie nur einmal an und lässt sie mit dem Recht zum Beitragen wieder löschen? Lässt sich ihr Inhalt lesen? Sonst braucht der Anspruch einen anderen Weg, der genau einen Rechner gewinnen lässt.
- Setzt und entfernt az Labels an einem PR, und nennt der Dienst, wann ein Label gesetzt wurde? ADR 0050 braucht die Zeit, damit ein altes Label nicht als neues Ergebnis zählt.
- Wie viele Aufrufe braucht ein Lesen von 50 offenen PRs mit Labels, Policies, Läufen und Reviews? Ein az-Aufruf dauert mehrere Sekunden, höchstens zwei laufen zugleich.
- Azure DevOps kennt keine Zuweisungen. Woran erkennt ein Autopilot, dass ein PR einem anderen gehört?

## Abnahmekriterien

- [ ] „Fastlane“ lässt sich an einem Azure-PR setzen und entfernen; das Label steht danach beim Dienst, und der PR geht vor wie bei GitHub.
  - Prüfung: critical · Test mit falschem Dienst und am Testprojekt · integration, manual
- [ ] Von zwei Rechnern bekommt genau einer den Anspruch auf einen Azure-PR; der andere startet nichts und zeigt, wer ihn hat. Ein Mensch kann ihn freigeben.
  - Prüfung: critical · Test mit zwei gleichzeitigen Versuchen und am Testprojekt · integration, manual
- [ ] Ohne Anspruch startet kein Autopilot an einem Azure-PR, auch nicht offline, abgemeldet oder ohne Schreibrecht; der Grund steht als Wort da.
  - Prüfung: critical · Test je Grund · integration
- [ ] Solange ein Autopilot es braucht, liest Minimap die Azure-PRs regelmäßig und meldet dieselben Ereignisse wie bei GitHub; endet der Bedarf, endet der Takt.
  - Prüfung: standard · Test des Vergleichs mit Azure-Daten und des Takts · integration
- [ ] PRs aus Forks melden nichts und starten keine Arbeit.
  - Prüfung: critical · Test mit einem PR aus einem Fork · integration
- [ ] Ist die Erweiterung aus oder die Verbindung auf diesem Rechner nicht bestätigt, geht kein Aufruf hinaus.
  - Prüfung: critical · Test zählt die Aufrufe · integration
- [ ] Für GitHub ändert sich nichts.
  - Prüfung: critical · bestehende Tests unverändert grün · integration

## Comments

2026-12-25 · Angelegt auf Wunsch des Nutzers, nach dem Einarbeiten von Fastlane, Anspruch und regelmäßigem Lesen aus `main`.
