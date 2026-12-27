---
title: "GitHub"
description: "GitHub-Kontrollzentrum für Pull Requests, Checks, Diskussionen und Freigabe über den gemeinsamen GitHub-Zugang."
epic: "integrations"
---

# GitHub

Das [GitHub-Kontrollzentrum](specs/kontrollzentrum.md) verwendet die vorhandene PR-Erweiterung und den GitHubClient. Die Regeln für Veröffentlichung und Merge stehen in [ADR 0039](../../docs/adr/0039-pr-freigabe-und-merge.md). Was Minimap aus Git selbst liest, steht im Feature [Git](../git/spec.md).

## Frühe Planung

Die folgenden Überlegungen aus [Ticket 01](issues/01-umfang-klaeren.md) dokumentieren den ursprünglichen Stand vor Einführung der PR-Erweiterung. Für Pull Requests gelten die neueren Entscheidungen oben. GitHub Issues sind weiterhin eine getrennte Frage.

## Grenzen, die schon gelten

- `PRODUCT.md` schließt ein Git-Interface für Version 1 aus; [ADR 0016](../../docs/adr/0016-git-nur-fuer-worktrees.md) und [ADR 0017](../../docs/adr/0017-git-status-in-der-statusleiste.md) begrenzen, wofür Minimap `git` aufruft. Eine GitHub-Anbindung braucht dazu eine eigene Entscheidung.
- Minimap merged nicht selbst (siehe [Verified Delivery](../verified-delivery/spec.md)).
- Markdown-Tickets unter `.scratch/` bleiben der Standard; GitHub ergänzt sie, ersetzt sie nicht.

## Kandidaten aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert); die Research-IDs stehen in Klammern.

- **PR und CI lesen** (G08): Status des PR und der CI zum Branch eines Worktrees anzeigen, nur lesend. Die Nachprüfung am Ziel-SHA und die Integration selbst plant [Verified Delivery](../verified-delivery/spec.md); dieses Feature liefert dann die Daten von GitHub.
- **GitHub-Issues** (G23, später): zuerst lesend importieren oder verlinken, mit stabiler ID, Herkunft und einer Regel für Konflikte.
- **GitHub-Status in der Kachel**: im Clickdummy [Popup-Miniatur](../app-rahmen/prototype/popup-miniatur/clickdummy.html) als Beispiel gezeigt, ohne Ticket.

## Offene Fragen

- Anmeldung: `gh` des Nutzers, ein Token oder eine GitHub-App? Wo liegt das Geheimnis, und was passiert ohne Anmeldung?
- Nur lesen, oder auch schreiben (Kommentar, PR anlegen)?
- Wie oft fragt Minimap nach, und wie zeigt es einen veralteten oder fehlenden Stand (Status immer auch als Wort)?
- Nur GitHub.com, oder auch GitHub Enterprise?

## Nicht hier

- Pakete über GitHub Releases verteilen: [release/02](../release/issues/02-pakete-veroeffentlichen.md).
- Issue-Vorlagen unter `.github/ISSUE_TEMPLATE/`: [release/06](../release/issues/06-fehler-melden.md).
- Die CI dieses Repositorys: Bereich [Technik](../architecture/spec.md).
