# GitHub-Kontrollzentrum

Das Kontrollzentrum öffnet sich über „Pull Requests“ und im Git-Kontrollzentrum unter „Pull Requests“. In den Einstellungen lässt es sich getrennt abschalten. Es braucht die PR-Erweiterung und funktioniert unabhängig vom Git-Kontrollzentrum.

## Was gehört wohin?

Der [GitHubClient](../../../src/main/ports/github-client.ts) bleibt der einzige Zugang im Hauptprozess. Die neue Seite meldet weder Routen noch zusätzliche Rechte an. Sie nutzt die Projektbindung und dieselbe lokale PR-ID wie die PR-Seite. [ADR 0039](../../../docs/adr/0039-pr-freigabe-und-merge.md) gilt für beide Ansichten.

| Aufgabe | Bedienung | Bestehender Weg |
| --- | --- | --- |
| Konto und Repository einordnen | Konto im Kopf, Repository und Nummer am PR, Zeitpunkt des letzten Abgleichs | PR-Snapshot mit Login, GitHub-Verknüpfung und Sync-Zeit |
| Liste laden und abgleichen | Neu laden liest den Projektstand. GitHub abgleichen fordert die entfernte Liste an. | PR-Store mit list und change(sync), projektgebundener Client |
| PR prüfen | Auswahl in der Liste, Checks unter dem Titel, Änderungen und Review | inspect mit Head und Basis, gemeinsame Detailansicht |
| Entwurf erstellen und veröffentlichen | Neuer PR, dann in der Übersicht Branch pushen und als Entwurf veröffentlichen | Vorhandener Entwurf, Vorschau, publish |
| Verknüpfen und lösen | Diskussion, Nummer oder Vorschlag prüfen und bestätigen | pair, lokales unpair |
| Beschreibungen und Kommentare | Diskussion, Unterschied der Texte prüfen, Beschreibung übernehmen oder senden, Kommentar oder Antwort vor dem Senden prüfen | interact für pull, push, comment mit Konto, Repository, Nummer und Stand |
| Integrieren | Review freigeben, danach in Übersicht die Zusammenführung gesondert bestätigen | merge mit erneuter Prüfung der Spitzen, Pflichtprüfungen und Sperren |

Die spezialisierten Aufrufer für Chat und Workflows bleiben bestehen. Die Seite bietet die gemeinsamen Benutzeraufgaben an. Sie liest keine fremden Sitzungen aus und schickt keine beliebigen URLs an den Client. Ein lokaler Entwurf ohne GitHub-Verknüpfung ist als „Unveröffentlicht“ erkennbar. Ein fehlender Kontostand bedeutet nicht automatisch, dass der Benutzer abgemeldet ist.

## Gemeinsame Module

- [usePrWorkspace](../../../src/renderer/src/composables/use-pr-workspace.ts) koordiniert das Laden der Liste und die Prüfung der Auswahl. Beide Seiten nutzen dieselbe Auswahl, dieselben Entwürfe und die Aktualisierung im [PR-Store](../../../src/renderer/src/stores/pull-requests.ts). Der Store liest die Details nach einer Remote-Aktion genau einmal neu.
- [Listenregeln](../../../src/renderer/src/pull-requests/list.ts) bestimmen Status, Filter und Suche für beide Ansichten. Der Filter des Kontrollzentrums verändert die Rangfolge und die Filter der PR-Seite nicht.
- [PluginPageLink](../../../src/renderer/src/components/frame/PluginPageLink.vue) fragt das Register nach Name und Verfügbarkeit. Bei fehlender Erweiterung verschwindet der Einstieg.
- Das Git-Kontrollzentrum gruppiert seine [Referenzen](../../../src/renderer/src/git-bar/center-references.ts) nach vollständigem Namen. Der gleiche Kurzname eines Tags und eines lokalen Branches bezeichnet zwei verschiedene Ziele. Die Auswahl eines Branches auf einem fremden Remote ordnet ihm keine gleichnamige lokale PR zu.

## Review-Eingang

Beim ausdrücklichen Abgleich ergänzt der GitHub-Client die Liste mit einer gebündelten GraphQL-Abfrage für offene PRs. Konto, Repository und Commit müssen übereinstimmen. Fehlgeschlagene Checks, direkte Anfragen, Änderungswünsche, offene Threads und lokale Notizen führen zum zugehörigen PR. Bei mehr als 50 Anfragen oder 100 Threads ist die Angabe unvollständig. Ohne Antwort bleibt der Zustand unbekannt. Für die Freigabe gilt weiterhin die aktuelle Einzelprüfung.

## Stapel und GitHub Actions

Die Reihenfolge im Stapel folgt Basis-Branches und expliziten Blockern der offenen PRs. Kreise und nicht eindeutige Vorgänger bleiben ohne Stufennummer. Die Stufen sind eine Planungshilfe. Die tatsächliche Freigabe und die Sperren bleiben beim PR-Dienst. Ein Klick öffnet die bekannte Einzelansicht mit ihren Abhängigkeiten.

„GitHub Actions“ am verknüpften PR lädt auf Wunsch bis zu 100 Läufe für dessen Kopf. Fehlerprotokolle kommen für den gewählten Versuch über [gh run view](https://cli.github.com/manual/gh_run_view). Die Anzeige ist auf das Ende des Protokolls begrenzt. Vor einer Wiederholung nennt die Rückfrage Konto, Ziel, Lauf, Versuch und Commit. Der Client prüft die Identität erneut und fordert über die [Workflow-Runs-API](https://docs.github.com/en/rest/actions/workflow-runs) die Wiederholung aller oder nur der fehlgeschlagenen Jobs an. Eine Bestätigung bedeutet, dass die Anfrage angenommen wurde. Das Ergebnis zeigt erst ein neuer Abruf.

## Bedienprobe

Ein Projekt mit lokalem Entwurf und GitHub-PR öffnen. Zwischen beiden wechseln, nach Nummer und Autor suchen, den letzten Abgleich prüfen. Einen Kommentar vorbereiten und vor dem Senden die Ansicht wechseln. Beim Zurückkehren muss der Text noch vorhanden sein. Erst nach der Vorschau darf die explizite Bestätigung den Auftrag senden. Mit deaktivierter PR-Erweiterung darf kein Einstieg ins GitHub-Kontrollzentrum erscheinen. Ein lokaler Git-Verlauf muss weiterhin funktionieren.
