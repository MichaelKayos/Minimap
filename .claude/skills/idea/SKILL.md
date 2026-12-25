---
name: idea
description: Startet mit /idea eine neue Minimap-Idee oder setzt eine vorhandene fort. Richtet Arbeitsstand, Worktree und lokalen PR ein, führt durch Ideation und Grilling und verknüpft Epic, Features und Tickets.
---

# Eine Idee für Minimap ausarbeiten

Nutze die Eingabe aus `$ARGUMENTS`, sofern vorhanden. Führe beide Interviews in dieser Unterhaltung. Stelle im Interview pro Nachricht genau eine Frage und warte auf die Antwort. Nutze schon bekannte Antworten und kläre aus dem Projekt selbst, was sich dort nachlesen lässt.

## Auswählen oder beginnen

Lies `CLAUDE.md` samt Projektregeln. Nutze das mit diesem Skill gelieferte Skript aus dem Projektstamm mit Node 24 oder 26. Merke dir seinen absoluten Pfad für den Fall, dass der Zielbranch älter ist.

- **Nur `/idea`** oder nur Leerzeichen: Rufe `node .claude/skills/idea/idea.mjs list` auf. Biete die vorhandenen Ideen mit Titel, Stufe und nächster offener Frage sowie „Neue Idee“ zur Auswahl an. Warte auf die Wahl. Bei leerem Bestand oder Wahl von „Neue Idee“ frage nach der Situation, die Minimap verbessern soll. Lege bei der Auswahl noch nichts an.
- **Mit Text oder Datei:** Entnimm dem Inhalt einen kurzen Arbeitstitel. Prüfe mit `list` und, soweit erreichbar, unter den offenen GitHub-PRs, ob es dieselbe Idee bereits gibt. Kläre mehrdeutige Treffer und fremde Zuständigkeiten vor dem Schreiben.
- **Fortsetzung:** Öffne den zugehörigen Worktree. Lies Idee, PR, Verknüpfungen und offene Fragen. Nutze denselben Arbeitsstand und dieselbe PR-ID. Für ältere PRs ohne lokale Arbeitskopie nutze nach Klärung der Zuständigkeit `continue-pr`. Eine Studio-Fassung ohne PR dient als Ausgangsmaterial einer neuen Idee. Bewahre die Quelle unverändert und verweise in der Ideennotiz auf die Fassung.

## Ein Aufruf für den Arbeitsstand

Sobald der Titel einer neuen Idee feststeht, starte vor der Detailrecherche genau einen Einrichtungslauf. Wähle einen kurzen freien Slug und setze für ein bekanntes GitHub-Konto zusätzlich `--assignee <login>`. Sind die Board-Bezüge schon bestätigt, übergib den Plan gleich mit (siehe unten).

```sh
node .claude/skills/idea/idea.mjs start --id dateisuche --title "Dateien schneller finden"
```

Der Aufruf holt den aktuellen Stand von `origin/main`, legt `idea/<slug>` in einem eigenen Worktree an, erstellt und bindet einen Minimap-Arbeitsstand und verknüpft ihn mit Branch, Ideennotiz und lokalem PR in `ideation`. Nur Idee und PR werden initial lokal committet. Es erfolgt kein Push. Nutze die zurückgegebenen Pfade und IDs und arbeite nur im Ziel-Worktree weiter. Bei einem Fehler prüfe die genannte Ursache und wiederhole denselben Aufruf mit derselben ID. Erzeuge keinen Ersatz-PR. Bei abweichendem Minimap-Profil setze `MINIMAP_IDEA_PROFILE` auf den tatsächlichen Nutzerdatenordner der App.

## Veröffentlichung anbieten

Zeige sofort Titel, lokale ID, Pfad, Zielrepository, Branch, Basis und den vorgesehenen Inhalt. Frage bei einem lokalen Entwurf als einzige Frage und warte auf die Antwort.

> Soll ich den Branch jetzt pushen, den PR als Draft auf GitHub veröffentlichen und seine Beschreibung während Ideation und Grilling laufend aktualisieren?

- **Ja:** Prüfe Ziel, Commitumfang und bestehende PRs erneut. Bei unerwarteten Änderungen halte an. Lies `.claude/skills/start-pr/SKILL.md` und führe nur Schritt 4 für genau diesen Entwurf aus, einschließlich ID-Marker und Rückverknüpfung. Committe nur den PR-Datensatz. Prüfe Nummer, URL, Branches und `isDraft` auf GitHub und zeige den Link. Bei Teilerfolg prüfe den tatsächlichen Stand vor jedem weiteren Versuch und melde, was noch fehlt.
- **Nein oder später:** Bleibe lokal, auch beim Stufenwechsel und bei der Übergabe. Frage erst auf Wunsch erneut. Bei bereits ausdrücklich gewünschter lokaler Arbeit überspringe die Frage.
- **Bereits veröffentlicht:** Zeige den Link. Fehlt die Freigabe für laufende GitHub-Änderungen in dieser Sitzung, frage einmal danach. Ist nur die Erstveröffentlichung freigegeben, führe die weiteren Änderungen lokal. Verwende kein `gh pr ready`.

## Den PR nach jeder Antwort fortschreiben

Diese Regel gilt für beide Interviews, auch beim Einsatz von `grilling`. Aktualisiere die Ideennotiz und die Beschreibung im lokalen PR-Datensatz nach jeder inhaltlichen Antwort oder neuen Erkenntnis, **bevor du die nächste Frage stellst**. Prüfe den Stand auch vor Stufenwechsel, Pause und Übergabe. Lies bei Wiederaufnahme zuerst den PR und knüpfe an der wichtigsten offenen Frage an.

Nutze die Abschnitte aus `PULL_REQUEST_TEMPLATE.md` im Beschreibungsteil vor `## Übergaben` oder `## Kommentare`, je nachdem, was zuerst kommt. Ergänze fehlende Abschnitte. Halte die Zusammenfassung knapp.

- **Ergebnisse** stehen unter `## Worum es geht` in den drei Zeilen der Vorlage: **Was** (aktueller Lösungsansatz), **Nutzen** (Zielgruppe und ihr Problem) und **Outcome** (gewünschtes Ergebnis und woran man es erkennt), in Alltagssprache. Kennzeichne Annahmen ausdrücklich. Sobald ein Clickdummy eine Richtung zeigt, folgt sein Bild nach `docs/howto/bild-im-pull-request.md`.
- **Entscheidungen** unter `## Änderungen` erhalten stabile Nummern wie D1, eine kurze Begründung und die Folge für den Umfang. Nur bestätigte Festlegungen zählen. Bei Kurswechseln verweise von der ersetzten Entscheidung auf die neue. Übernimm dieselben Nummern später in die Spezifikation.
- **Offene Fragen** unter `## Offen` stehen in der Reihenfolge ihrer Abhängigkeiten, die nächste Frage zuerst. Überführe geklärte Punkte in Ergebnisse oder Entscheidungen und entferne sie aus der offenen Liste. Halte nötige Recherche und ausstehende Clickdummy-Prüfungen sichtbar.

Lies vor jedem Schreiben die neueste Fassung. Ändere nur betroffene Passagen. Bewahre fremde Beiträge, Metadaten, Übergaben, Prüfstände und den abschließenden GitHub-ID-Marker. Ergänze Links zu Plan und Tickets, sobald sie existieren. Überspringe unveränderte Stände.

Bei freigegebener laufender Veröffentlichung aktualisiere nach jeder Änderung die Beschreibung desselben PRs. Lies mit `gh pr view <nummer> --json body,headRefName,baseRefName,state` den aktuellen Text, gleiche parallele Änderungen mit dem letzten gemeinsamen Stand ab und sende die zusammengeführte Beschreibung mit `gh pr edit <nummer> --body-file <datei>`. Prüfe den gespeicherten Text durch erneutes Lesen. Veröffentliche nur die vereinbarten Ergebnisse. Vermeide Einzelkommentare und Commits pro Antwort.

Bei Konflikten oder Ausfall sichere den Stand lokal, melde den ausstehenden Abgleich und arbeite lokal weiter. Ein Sync vom GitHub-Text oder ein Stufenwechsel darf lokale Änderungen erst nach dem Abgleich ersetzen. Hole bei wiederhergestellter Verbindung nur den aktuellen freigegebenen Stand nach. Nenne bei Pause und Abschluss den tatsächlichen Speicherstand.

## Projektkontext vorbereiten

Lies `PRODUCT.md` und `docs/agents/issue-tracker.md`. Ziehe die passenden Begriffe aus `GLOSSARY.md` heran.

- Sobald das Thema feststeht, suche unter `.scratch/*/spec.md` den passenden Bereich. Prüfe dort verwandte Pläne, Tickets und vorhandene Recherche sowie den heutigen Ablauf im Produkt. Prüfe bei Bedarf die einschlägigen Architekturentscheidungen.
- Nenne kurz, was es schon gibt und welche Frage offen ist. Bei einer Fortsetzung knüpfe an der ersten offenen Entscheidung an. Wenn mehrere Entwürfe infrage kommen, kläre zuerst, welcher gemeint ist.

## Ideation

Beginne gleich mit der ersten offenen Frage. Erkunde an einem konkreten Beispiel, wer gerade was erreichen möchte, woran es heute hakt und woran die Person eine Verbesserung erkennen würde.

Zeige anschließend wenige wirklich unterschiedliche Wege am selben Beispiel. Erkläre jeweils Nutzen und Preis, auch wenn schon eine kleine Änderung am bestehenden Ablauf genügt. Empfiehl eine Richtung mit Begründung und lass den Nutzer wählen oder eine weitere einbringen.

Fasse den Stand als kurze Feature-Definition zusammen. Trenne Problem, Zielgruppe, gewünschtes Ergebnis, Annahmen und offene Fragen. Sobald die Richtung gewählt ist, gehe mit der ersten Entscheidungsfrage ins Grilling über.

## Reife für das Board

Prüfe nach jeder inhaltlichen Antwort, ob Zielgruppe, konkretes Problem, angestrebtes Ergebnis und die Grenze der ersten nutzbaren Version klar sind. Sobald das zutrifft, schlage die passende Zuordnung vor, auch mitten im Interview. Suche zuerst aktive Features und passende offene Tickets. Zeige bestehende und neu anzulegende Objekte getrennt. Nur wenn kein Bereich passt, schlage ein neues Feature vor. Übernimm sein bestehendes Epic oder schlage ein passendes vor. Erfinde keine Platzhalter. Kläre offene Produktfragen über ein Grilling-Ticket, falls ein Umsetzungsticket noch zu früh wäre.

Nach Zustimmung schreibe die Auswahl in eine temporäre JSON-Datei außerhalb des Repositorys. Rufe das Skript mit derselben ID im Projekt auf. Es ergänzt die Verknüpfungen am bestehenden Arbeitsstand. Prüfe die zurückgegebenen Links und setze danach das Interview fort.

```sh
node .claude/skills/idea/idea.mjs start --id dateisuche --plan <datei.json>
```

Für ein bestehendes Feature mit vorhandenem Ticket genügt beispielsweise `{"feature":"dateien","tickets":[{"file":"01-ablauf.md"}]}`. Prüfe vorab die tatsächlichen Dateinamen. Für ein neues Feature mit neuem Ticket in einem vorhandenen Epic gilt folgendes Format.

```json
{
  "epic": "navigation",
  "feature": "dateisuche",
  "newFeature": {"title": "Dateisuche", "description": "Dateien anhand ihres Namens finden."},
  "tickets": [{
    "file": "01-suchbereich.md",
    "create": {
      "title": "Suchbereich festlegen",
      "description": "Klären, welche Ordner die Suche einschließt.",
      "type": "grilling",
      "criteria": ["Einbezogene und ausgeschlossene Ordner sind benannt."]
    }
  }]
}
```

Für ein bestätigtes neues Epic ersetze `epic` durch `newEpic` mit `id`, `title` und `description`. Zur Verknüpfung eines weiteren Features verwende dessen Plan mit derselben Ideen-ID. Prüfe den Diff. Das Skript lässt Board-Änderungen lokal. Halte die frühere Entscheidung zur Veröffentlichung ein.

## Grilling

Wechsle mit `stage-pr` für denselben PR zu `design`. Bei lokalem Entwurf, fehlender GitHub-Freigabe oder ausstehendem Abgleich nutze ausschließlich `pr-record.mjs --set --id <id> --stage design --dir <worktree>` und committe nur den Datensatz. Respektiere die Veröffentlichungsentscheidung auch in nachfolgenden Skills.

Nutze den Skill `grilling`, falls verfügbar, mit der bisherigen Definition und den getroffenen Entscheidungen. Falls er fehlt, führe das Interview selbst nach den folgenden Regeln fort.

Kläre zuerst Entscheidungen, von denen andere abhängen. Spiele den gewählten Ablauf vom Auslöser bis zum Ergebnis durch. Stelle jeweils die folgenreichste offene Frage, gib eine begründete Empfehlung und erkläre die Konsequenz. Prüfe Widersprüche an konkreten Gegenbeispielen.

Grenze die kleinste nützliche Version und bewusste Auslassungen ab. Prüfe je nach Thema Abbruch, Fehler, parallele Sessions, Schutz laufender Arbeit, verständliche Statuswörter und Unterschiede zwischen Plattformen. Leite beobachtbare Abnahmekriterien ab. Bleibt eine Frage nur durch Recherche oder einen Clickdummy entscheidbar, benenne sie als solche.

## Board zum Abschluss abgleichen

Zeige die nummerierten Entscheidungen, offene Fragen, den vorgeschlagenen Bereich und den Ticketschnitt samt Abhängigkeiten. Nutze bereits bestätigte Zuordnungen weiter. Hole Zustimmung für verbleibende Änderungen ein und verwende für neue Zuordnungen denselben Planaufruf. Bei einer Pause gib einen kompakten Zwischenstand mit PR und nächster offener Frage aus.

Nach Zustimmung lies `docs/agents/triage-labels.md` und `.minimap/workflow.json`. Schreibe auf Deutsch nach dem Issue-Tracker und prüfe vor dem Speichern erneut den aktuellen Bestand.

- Ergänze den passenden aktiven Bereich. Nur wenn keiner passt, lege einen neuen mit `spec.md` samt Titel und Beschreibung an. Verlinke größere Pläne unter `specs/<plan>.md` in der Bereichsübersicht.
- Halte Entscheidungen in der Spezifikation und ihre Folgen in den betroffenen Tickets fest. Ergänze vorhandene Tickets, erhalte Board-Felder und Verlauf. Verwende für neue Tickets freie Nummern unter `issues/`, passende Typen, Blocker und prüfbare Kriterien. Beginne mit `needs-triage`, bei fehlender Auskunft mit `needs-info`. Offene Ticketfragen gehören unter `## Comments`.
- Prüfe Links, Nummern und Abhängigkeiten und zeige die geänderten Dateien. Starte weder Umsetzung noch Autopilot eigenständig.

Frage zum Abschluss des Grillings, wie es weitergehen soll. `/implement-feature` setzt alle Tickets des Bereichs jetzt mit Subagenten um. `/ready-for-orchestrator` dokumentiert die Sitzung, prüft die Tickets und übergibt geeignete an den Autopiloten. Bei offenen Designfragen empfehle zuerst die passende Klärung, etwa `/ui-clickdummy`. Warte auf die Wahl.
