# Azure DevOps lesen über die az CLI

23. Dezember 2026 · Angenommen am 23. Dezember 2026 durch den Nutzer. [ADR 0058](0058-pull-requests-ueber-eine-plattform.md) ändert den Teil zu Pull Requests. Plan: [Azure DevOps lesen](../../.scratch/azure-devops/specs/azure-devops-lesen.md), Belege: [Was die az CLI liefert](../../.scratch/azure-devops/research/azure-devops-lesen/az-cli.md).

**Ausgangslage.** Minimap kennt als entfernten Dienst nur GitHub, über `gh` mit der Anmeldung der Person ([ADR 0021](0021-chat-git-und-github.md)). Backlog, Pull Requests und CI eines Azure-DevOps-Projekts sollen dazukommen, zuerst nur lesend.

**Entscheidung.**

- **Nur az, nur mit der Anmeldung der Person.** Ein Adapter startet `az` ohne Shell aus festen Installationsorten. Minimap speichert kein Token, meldet nicht an und installiert nichts; die Selbstinstallation von Erweiterungen ist für den Prozess abgeschaltet.
- **Fester Host, bestätigte Verbindung.** az schickt die Anmeldung an die Adresse aus `--org`. Minimap nimmt darum nur einen Organisationsnamen an, baut `https://dev.azure.com/<name>` selbst und startet erst, wenn die Person die Verbindung auf diesem Rechner bestätigt hat. Eine Verbindungsdatei aus einem fremden Repository allein löst nichts aus. Kein Wert von außen, der mit `@` beginnt, erreicht az: az läse sonst die genannte lokale Datei und schickte ihren Inhalt an den Dienst.
- **Eine feste Liste lesender Aufrufe.** Der Port bietet Vorgänge wie „offene Work Items“, keinen freien Aufruf. `az devops invoke` mit POST kommt nur für `wiql` und `workItemsBatch` vor, die lesen.
- **Das Backlog im Repository ist ein Abbild.** Die Wahrheit liegt in Azure DevOps. Ein Abruf schreibt nur auf Klick und nur Dateien, die er selbst angelegt hat.
- **Teams nur auf dem Rechner.** (Ergänzt am 25.12.2026, azure-devops/14.) Der Abruf liest auch die Teams und was zu ihrem Backlog gehört. Das steht in den App-Daten; ins Repository kommt davon nichts, und die Dateien des Abbilds bleiben gleich. An az geht nur die Kennung eines Teams, nie sein Name.
- **Pull Requests über eine Fähigkeit.** (Noch nicht gebaut; ADR 0058 ändert diesen Punkt, auch „GitHub bleibt, wo es ist“.) Der Kern erklärt die Fähigkeit `pull-request-source` (Haupt, viele Anbieter, nur Kern). Die Erweiterung `azure-devops` bietet sie an, die PR-Erweiterung fragt sie; keine importiert die andere. GitHub bleibt, wo es ist.

**Warum.** Wer az nutzt, ist schon angemeldet, und die Regeln der Organisation gelten weiter. Die feste Liste macht „nur lesend“ prüfbar statt versprochen. Über die Fähigkeit lässt sich Azure DevOps abschalten und entfernen, ohne die PR-Erweiterung zu ändern.

**Verworfen.**

- **REST direkt mit eigenem Token:** schneller, aber Minimap müsste ein Geheimnis verwalten.
- **GitHub gleich mit auf die Fähigkeit umbauen:** größerer Umbau an schreibenden Wegen ohne Nutzen für dieses Inkrement.
- **Work Items als Tickets unter `.scratch/`:** Das Board würde sie ändern, und Azure DevOps wüsste nichts davon.

**Folgen.**

- Schon ein Aufruf dauert Sekunden, der erste gemessen 27 s, ein großes Backlog braucht viele. Abrufe können also Minuten dauern; sie laufen auf Klick, sind abbrechbar und zeigen den letzten Stand mit Uhrzeit.
- Inhalte fremder Work Items liegen im Repository und werden von Agenten gelesen. Sie sind als fremde Daten gekennzeichnet; vor dem ersten Abruf fragt Minimap nach.
- Schreiben nach Azure DevOps braucht eine eigene Entscheidung.
