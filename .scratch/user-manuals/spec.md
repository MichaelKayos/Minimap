---
title: "User Manuals"
description: "Minimap liefert ein offline lesbares Handbuch mit, das beim Build aus ausgewählten Markdown-Dateien im Minimap-Repo entsteht."
---

# User Manuals

## Das Handbuch in der App

Im linken Ribbon steht **Handbuch** direkt über **Einstellungen**. Ein Klick
öffnet das Handbuch als eigene Ansicht im Hauptbereich.

Wer mitten in einer Aufgabe steckt, soll direkt die passende Anleitung finden.
Wer Minimap zum ersten Mal öffnet, soll an einem kleinen Beispiel üben können.
Das Handbuch gehört zur installierten Minimap-Version und bleibt auch ohne
geöffnete Projektumgebung verfügbar.

Die Startseite bietet vier Einstiege nach [Diátaxis](https://diataxis.fr/).
Am Beispiel des Workflow-Boards zeigt sich, wie sich die Artikel unterscheiden.

| Einstieg | Frage | Beispielartikel |
| --- | --- | --- |
| Tutorials | Wie fange ich an? | Gemeinsam ein erstes Ticket anlegen und bis zur Prüfung begleiten |
| Anleitungen | Wie erledige ich eine bestimmte Aufgabe? | Ein Ticket in eine andere Spalte verschieben |
| Referenz | Was kann ich nachschlagen? | Felder und zulässige Werte einer Ticketdatei |
| Erklärungen | Warum funktioniert das so? | Wie Markdown-Dateien und Board zusammenhängen |

Jeder Artikel hat einen Schwerpunkt. Das Tutorial kann etwa auf die vollständige
Feldreferenz verweisen, damit der erste Durchlauf kurz bleibt.

## Kontextsensitive Hilfe in Version 1

Ein kleines Hilfe-Symbol direkt an einer Funktion öffnet mit einem Klick den
passenden Artikel in der Handbuchansicht. Die Startseite und die manuelle
Artikelsuche entfallen bei diesem Einstieg. Das Symbol ist per Tastatur
erreichbar und benennt die Funktion im zugänglichen Namen, etwa „Hilfe zum
Verschieben von Tickets“.

Die Funktion verweist auf die stabile Artikel-ID im Manifest. So bleibt die
Verknüpfung bei umbenannten Dateien erhalten. Für die Sprachwahl und den
Hinweis bei fehlender Übersetzung gelten dieselben Regeln wie beim Einstieg
über das Ribbon.

## Zurück zur vorherigen Ansicht

Das Handbuch nutzt den bestehenden Ansichtsverlauf des Fensters. Ob über
das Ribbon oder ein Hilfe-Symbol geöffnet, ein Klick auf **Zurück** in der
Titelzeile führt zur vorherigen Ansicht mit ihrem bisherigen Zustand.

Wer etwa aus einer geteilten Ansicht die Hilfe öffnet, findet danach dieselben
Dateien und Sessions in derselben Anordnung vor. Das zuvor aktive Feld ist
wieder aktiv. Auswahl und Scrollposition bleiben erhalten. Die Rückkehr
stellt die Ansicht wieder her, laufende Sessions arbeiten währenddessen weiter.

Für die Rückkehr zählt der gesamte Handbuchbesuch als ein Verlaufseintrag.
Auch nach einem Artikellink oder mehreren Suchsprüngen genügt ein Klick auf
**Zurück**, um die Arbeit an der Ausgangsstelle fortzusetzen.

## Markdown-Inhalte in Version 1

- Artikel unterstützen formatierten Text mit Überschriften, Hervorhebungen und Listen sowie Tabellen, Inline-Code und Codeblöcke.
- Screenshots und animierte GIFs werden über die Markdown-Bildsyntax mit relativem Pfad eingebunden. Der Build liefert die verknüpften Medien mit, damit auch die Animationen offline abspielen.
- Hinweisboxen verwenden dieselbe Schreibweise wie die Markdown-Vorschau von Minimap, etwa `> [!NOTE]`, `> [!TIP]` oder `> [!WARNING]`.
- Interne Links öffnen den Zielartikel direkt in der Handbuchansicht. Die Sprachwahl gilt auch beim Folgen eines Links.

### Beispiel für einen Artikelausschnitt

```markdown
![Workflow-Board mit markierter Prüfspalte](../bilder/pruefspalte.png)

![Ein Ticket wandert per Drag-and-drop in die Prüfspalte](../bilder/ticket-verschieben.gif)

> [!TIP]
> Die Namen der Spalten können je nach Projekt abweichen.

Mehr dazu steht in der [Referenz der Ticketfelder](./ticketfelder.md).
```

## Inhaltsverzeichnis im Artikel

Rechts neben dem geöffneten Artikel steht ein automatisch erzeugtes
Inhaltsverzeichnis. Es übernimmt die Abschnittsüberschriften der angezeigten
Markdown-Datei in ihrer Reihenfolge und bildet die Überschriftenebenen durch
Einrückung ab. Der Artikeltitel (erste H1) entfällt. Ein Klick auf einen
Eintrag scrollt zur entsprechenden Überschrift.

Beim Scrollen bleibt das Inhaltsverzeichnis sichtbar und hebt den aktuellen
Abschnitt hervor. Maßgeblich ist die letzte Abschnittsüberschrift, die den
oberen Rand des Lesebereichs erreicht hat. Am Artikelende wird der letzte
Abschnitt markiert, auch wenn er zu kurz ist, um bis nach oben zu scrollen.
Die Markierung folgt auch Sprüngen zu Suchtreffern.

## Sprache des Handbuchs

Das Handbuch folgt automatisch der App-Sprache. Fehlt für einen Artikel die
Übersetzung, öffnet sich die englische Fassung. Unter dem Titel steht dann
ein dezenter Hinweis, etwa „Dieser Artikel ist derzeit nur auf Englisch verfügbar.“
Die übrige Oberfläche bleibt in der gewählten Sprache.

Navigation und Volltextsuche verwenden für jeden Artikel dieselbe Sprachfassung,
die sich beim Lesen öffnet. So bleiben auch rein englische Artikel auffindbar,
ohne dass übersetzte Artikel doppelt in der Trefferliste erscheinen.

## Volltextsuche in der Seitenleiste

Das Suchfeld oben in der Seitenleiste durchsucht das gesamte Handbuch über
alle vier Kategorien hinweg. Es berücksichtigt Titel, Zwischenüberschriften
und den vollständigen Artikeltext. Welcher Artikel gerade geöffnet ist und
welche Kategorien aufgeklappt sind, schränkt die Suche nicht ein.

Die Suche funktioniert offline mit den im Manifest aufgeführten Artikeln.
Wer etwa im Tutorial nach einem Begriff sucht, der nur im Fließtext eines
Referenzartikels vorkommt, findet diesen Artikel auch bei eingeklappter Referenz.

## Fundstellen im geöffneten Artikel

Solange ein Suchbegriff eingegeben ist, hebt das Handbuch alle Fundstellen
im geöffneten Artikel hervor. Die aktuelle Fundstelle ist zusätzlich markiert.
Mit **Vorheriger Treffer** und **Nächster Treffer** springt man innerhalb
dieses Artikels zur jeweiligen Fundstelle und bringt sie in den sichtbaren
Ausschnitt. Die Trefferliste in der Seitenleiste umfasst weiterhin das gesamte
Handbuch.

Beim Leeren des Suchfelds verschwinden die Hervorhebungen und die Navigation
zwischen den Fundstellen. Der Artikel bleibt an der aktuellen Leseposition geöffnet.

## Manifest

`user-manuals-manifest.json` liegt im Stamm des Minimap-Repos und wählt die
Artikel ausdrücklich aus. So können interne Entwicklungsdokumente neben den
Handbuchseiten liegen, ohne in der App zu erscheinen.

Beispiel für einen Artikel in beiden App-Sprachen mit beispielhaften Pfaden

```json
{
  "articles": [
    {
      "id": "move-ticket",
      "type": "how-to",
      "files": {
        "de": "docs/manual/de/ticket-verschieben.md",
        "en": "docs/manual/en/move-ticket.md"
      }
    }
  ]
}
```

- Die stabile `id` verbindet die Sprachfassungen auch bei einer Umbenennung der Dateien.
- `type` ordnet den Artikel einem Einstieg zu (`tutorial`, `how-to`, `reference` oder `explanation`). Innerhalb des Einstiegs gilt die Reihenfolge im Manifest.
- Jeder Artikel hat eine englische Fassung (`files.en`). Solange die deutsche Übersetzung fehlt, entfällt `files.de`.
- Die erste H1 der jeweiligen Markdown-Datei liefert den Titel für die Navigation.
- Der Build prüft eindeutige IDs, bekannte Typen und vorhandene Markdown-Dateien innerhalb des Repos. Bei einem Fehler nennt er den betroffenen Eintrag und den Grund.
- Relative Medienpfade und Artikellinks gehen von der jeweiligen Markdown-Datei aus. Der Build prüft, ob die Medien im Repo liegen und die Zielartikel im Manifest stehen. Über die `id` findet die App die passende Sprachfassung des verlinkten Artikels.
- Die App liest die mitgelieferten Inhalte lokal. Ein Wechsel der Projektumgebung ändert das Handbuch nicht.

## Abgenommener Clickdummy

Der [Clickdummy](prototype/handbuch/README.md) ist seit dem 18.12.2026 die
Gestaltungsgrundlage für Version 1. Die folgenden Entscheidungen gelten für die Umsetzung.

1. Links stehen Suche und aufklappbare Kategorien, in der Mitte der Artikel, rechts die Gliederung. Die Übersicht zeigt die vier Leitfragen und direkte Artikellinks. Bei wenig Platz öffnet das Listensymbol die Gliederung, im schmalen Fenster die Lupe die Artikelsuche.
2. Die Suche ersetzt die Kategorien durch eine Trefferliste mit Artikelzahl, Kategorie, Titel und markiertem Textausschnitt. Die Auswahl springt zur ersten Fundstelle. Die Kopfzeile zeigt die aktuelle Position und die Trefferzahl im Artikel.
3. Ein erstes Ticket für einen Tippfehler führt durch die vier Kategorien. Ausgangspunkt sind die sechs Artikel im [Beispielmanifest](prototype/handbuch/user-manuals-manifest.json). Die Anleitung zur Übergabe (`review`) demonstriert die englische Ersatzfassung.
4. Die Hilfe neben Sessions führt zur Statusreferenz (`sessions`), im Feature Backlog zum Tutorial (`first`) und im Board zur Anleitung zum Verschieben (`move`).

5. Das Manifest im Repo-Stamm bestimmt Auswahl und Reihenfolge. Der Build prüft Artikel und lokale Medien und liefert das Handbuch offline mit der App aus.
6. Die App wählt pro Artikel die Oberflächensprache oder ersatzweise Englisch mit Hinweis. Dieselbe Auswahl gilt für Suche und Links.
7. Die Lesedarstellung unterstützt alle oben aufgeführten Markdown-Inhalte einschließlich Screenshots, animierter GIFs und Hinweisboxen.
8. Die Treffersteuerung wechselt innerhalb eines Artikels mit Umlauf. Die Gliederung folgt der Leseposition und den Suchsprüngen.
9. Der feste Ribbon-Eintrag über Einstellungen und die kontextsensitive Hilfe öffnen je einen Besuch im Fensterverlauf. Zurück stellt die vorherige Arbeit wieder her. Ohne Umgebung dient ein Handbuch-Link im Startfenster als Einstieg.

## Tickets

| Umsetzung | Blockiert durch |
| --- | --- |
| [01 · Handbuch aus dem Manifest bauen](issues/01-manifest.md) | – |
| [02 · Die ersten sechs Handbuchartikel veröffentlichen](issues/02-artikel.md) | 01 |
| [03 · Artikel in der App-Sprache auswählen](issues/03-sprache.md) | 01 |
| [04 · Handbuch im Ribbon öffnen und Artikel auswählen](issues/04-ansicht.md) | 03 |
| [05 · Markdown mit Medien und internen Links lesen](issues/05-leseansicht.md) | 04 |
| [06 · Rechts im Artikel navigieren](issues/06-gliederung.md) | 05 |
| [07 · Alle Handbuchartikel offline durchsuchen](issues/07-suche.md) | 05 |
| [08 · Zwischen Fundstellen im Artikel wechseln](issues/08-fundstellen.md) | 06, 07 |
| [09 · Aus dem Handbuch zur Arbeit zurückkehren](issues/09-verlauf.md) | 04 |
| [10 · Hilfe aus Sessions, Feature Backlog und Board öffnen](issues/10-kontexthilfe.md) | 02, 08, 09 |
