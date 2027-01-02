# Artefakte an Pull Requests und Tickets

**Entwurf für Nordlicht · 1. Januar 2027**

Ich möchte am Handy sehen, welcher Test den Fehler im CSV-Export belegt und ob er die aktuelle Änderung prüft.
Den Plan finde ich beim Ticket, den Testbericht mit Vorher- und Nachherbild beim PR. Beides bleibt im Projekt lesbar, wenn GitHub ausfällt.

## Was Minimap heute hat

- Die [lokale PR-Akte](../../../src/main/pull-requests/records.ts) liegt unter `.minimap/pull-requests/<id>.md`. Das Board ordnet Tickets über [Markdown-Dateien](../../../docs/agents/issue-tracker.md) zu.
- Die [Inbox](../../../docs/agents/agent-inbox.md) verwaltet Dateikopien je Unterhaltung. Die [PR-Ansicht](../../../src/shared/pull-request-view.ts) kennt unter anderem Dateien, Checks und Kommentare.
- Dem [GitHub-Zugang](../../../src/main/ports/github-client.ts) und der PR-Ansicht fehlt der Austausch von PR- und Issue-Artefakten. Der folgende Ablauf ist ein Vorschlag. Build-Ausgaben von GitHub Actions bleiben separat.

## A1 · Vom lokalen Entwurf zur prüfbaren Fassung

1. Im Ordner Nordlicht lege ich am Ticket „CSV mit Umlauten“ den Plan an. Ohne Git, Konto oder Netzwerk kann ich ihn lesen, ändern, vergleichen und eine alte Fassung wieder aufnehmen.
2. Ein Agent legt an seinem lokalen PR „CSV exportieren“ einen Testbericht ab. Er nennt Testfall, Soll, Ist, Testbefehl, Umgebung, Lauf und geprüften Stand. Ich sehe auch ausgelassene Tests und kann den Lauf am Rechner gezielt wiederholen.
3. Der Bericht bleibt beim Übergang vom Agenten zu meinem Arbeitsstand mit seinem Ursprung verknüpft. Für meinen PR nach `main` wähle ich Belege einzeln aus. Eine andere Vergleichsbasis verlangt eine neue Prüfung.

Unter `.minimap/artifacts/<id>/` liegen Metadaten mit Formatversion, unveränderliche Fassungen und ausgewählte Medien.
Jede Fassung hält Namen, Typ, Originalinhalt, Autor, Zeitpunkt, Vorgänger und Prüfsummen fest. Ein lokaler Verweis nennt Projekt, PR- oder Ticket-ID und die Fassung.
Die IDs bleiben beim Umbenennen und späteren Anschluss an Git erhalten. Gleichzeitiges Speichern prüft die Ausgangsfassung. Bei Abweichung bleiben beide Entwürfe erhalten.
Minimap nimmt diesen privaten Bestand bei der Git-Einrichtung von automatischen Commits aus. Daten werden erst nach ausdrücklicher Auswahl geteilt.

## A2 · Welche Inhalte passen wohin?

| Typ | Inhalt | Pull Request | Issue |
| --- | --- | --- | --- |
| `generic` | Markdown, etwa Testbericht oder Konzept | Ja | Ja |
| `embedded_html` | Eigenständige HTML-Datei, etwa ein interaktiver Entwurf | Ja | Ja |
| `plan` | Umsetzungsplan in Markdown | Nur als bewusst gewählte Markdown-Kopie | Ja |
| `link` | Benannte HTTP- oder HTTPS-Adresse | Nur als bewusst gewählte Markdown-Kopie | Ja |

Eine Kopie erhält eine eigene ID und verweist auf das Original. Der Typ des Originals bleibt erhalten. Name und Originalinhalt jeder Fassung lassen sich einzeln exportieren.
Für Markdown einschließlich Issue-Plänen können die CLI-Werkzeuge Bilder und Videos hochladen. Im Text stehen danach die GitHub-Adressen.
Pro Aufruf sind bis zu 50 Anhänge möglich. PNG, JPG/JPEG, GIF, WebP und SVG dürfen je 10 MiB groß sein, MP4, MOV und WebM je 100 MiB. Der Tarif kann Videos weiter begrenzen.
Vor dem Senden prüfe ich die gewählten Dateien, den Alternativtext für Bilder und die Textvorschau. Nur die Exportkopie ersetzt lokale Verweise. Die App übernimmt ausschließlich ausgewählte reguläre Dateien im freigegebenen Ordner und folgt keinen symbolischen Verweisen.
Beim Import bleiben die Adressen erhalten. Erst „Medien lokal speichern“ lädt ausgewählte Dateien. Fehlende Medien und teilweise erfolgreiche Uploads sind einzeln sichtbar.

## A3 · Welcher Stand ist belegt?

| Anzeige am Bericht | Wann sie gilt |
| --- | --- |
| Aktuell | Geprüfte lokale Quell- und Zielrevision stimmen mit dem Vergleich überein. Bei Git kommen die entsprechenden vollständigen Commit-IDs hinzu. |
| Veraltet | Quelle oder Basis hat sich geändert. Der alte Bericht bleibt am geprüften Stand erreichbar. |
| Ohne Stand | Der Bericht hat keinen Bezug zu einer Revision. |
| Ungeprüft | Die Zuordnung ist unvollständig, etwa bei einem importierten PR-Bericht ohne bekannte Vergleichsbasis. |

Ohne Git identifizieren unveränderliche lokale Momentaufnahmen den Vergleich. Beim späteren Zuordnen eines Commits müssen die Inhalte übereinstimmen.
Für eine PR-Fassung ist `commit_oid` optional. Die CLI-Erweiterung wählt normalerweise den aktuellen PR-Kopf. Minimap zeigt vor dem Senden die vollständige Commit-ID oder „Ohne Stand“. Alte Ergebnisse wechseln nie automatisch auf einen neuen Kopf.
Bei Issues gibt es keine Commit-Zuordnung. Ein Plan bleibt Kontext. Ein Bericht allein setzt weder Prüfstatus noch Review-Freigabe und löst keinen Merge aus.

## A4 · GitHub gezielt verbinden

Beide Angebote sind in öffentlicher Vorschau. Die PR-Vorschau wird je Konto aktiviert. Der geplante Austausch nutzt REST. Als CLI-Alternativen gibt es die Erweiterung `gh-pr-artifact` und ab GitHub CLI 2.103.0 `gh issue artifact`. Minimap prüft vorab, welche Funktionen und Rechte für das gewählte Ziel verfügbar sind.
Ich ordne ein Ticket einem Issue oder eine PR-Akte einem PR zu. Vor dem Übertragen sehe ich Konto, Host, Repository, Zielart, Nummer, Fassung, Medien und Richtung.
Die Zuordnung speichert zusätzlich die entfernte Artefakt-ID, ihre Nummer im Ziel, den Link und den letzten gemeinsamen Stand. Ein gleichlautender Name genügt nie.
Ich kann ein vorhandenes Artefakt direkt über seine URL auswählen und auch ohne lokale Git-Arbeitskopie importieren. Das Handy braucht keine eigene GitHub-Anmeldung.
„Nur lokal“, „Abgeglichen“, „Lokal geändert“, „Auf GitHub geändert“ und „Konflikt“ beschreiben die Übertragung. Der Prüfstand des Berichts bleibt davon unabhängig.

| REST unter `/repos/{owner}/{repo}` | `/pulls/{nr}/artifacts` | `/issues/{nr}/artifacts` |
| --- | --- | --- |
| Lesen | Anmeldung auch bei öffentlichen Repositories, „Pull requests“ lesen | Öffentlich auch ohne Anmeldung, sonst „Issues“ oder „Pull requests“ lesen |
| Schreiben | „Pull requests“ schreiben. Medien erfordern zusätzlich Schreibzugriff auf das Repository. | „Issues“ schreiben und das Issue ändern dürfen |
| Liste | GET mit `commit_oid=current`, voller Commit-ID oder `all`. Seiten über `Link`. Typ lokal filtern. | GET nach Nummer, optional `type`. Seiten bis zur ersten kurzen Seite lesen, auch ohne `Link`. |
| Anlegen | PUT unter eigenem Namen legt an oder aktualisiert das eigene Artefakt. Typ immer mitsenden. | POST mit Name, Typ und Inhalt erzeugt ein neues Artefakt. |
| Einzelansicht | GET per Nummer, Versionsseiten absteigend | GET per Nummer, Versionsseiten absteigend |
| Ändern | PATCH per Nummer oder eindeutigem eigenem Namen. Inhalt und Commit änderbar, Name und Typ fest. | PATCH per Nummer für Name oder Inhalt. Typ fest. |
| Entfernen | DELETE per Nummer oder eindeutigem eigenem Namen | DELETE per Nummer, samt Versionsgeschichte |

Die PR-Liste wählt die jüngste erhaltene Fassung am gesuchten Commit, ersatzweise die jüngste ungebundene. Fehlt beides, fehlt der Eintrag.
Für den vollständigen Import mit `all` alle PR-Artefakte ermitteln und je Nummer alle erhaltenen Versionen über `has_next_page` laden. Auch Issue-Verläufe vollständig lesen.
Die Web-Reihenfolge der Issue-Artefakte lässt sich über diese REST-Endpunkte weder lesen noch ändern. Die Sortierung in Minimap gilt deshalb nur vor Ort.

## A5 · Abgleichen, wiederherstellen und löschen

- Vor dem Schreiben Ziel und letzte Fassung erneut lesen. Vor dem Anlegen die Namensregeln prüfen. Ein PR-Artefakt darf höchstens 231 Zeichen im Namen haben und nicht nur aus ASCII-Ziffern bestehen. Ein eigenes namensgleiches Artefakt erst nach bestätigter Zuordnung aktualisieren.
- Originaltext, entfernte Versionsnummer, Autor, Zeit, Name und gegebenenfalls Commit je Version übernehmen. Beim erneuten Import bereits bekannte Fassungen überspringen. Unbekannte Typen unverändert und schreibgeschützt erhalten.
- Wiederherstellen speichert eine frühere Fassung als neue. Bei einem PR behält ein PATCH ohne Commit die bestehende Zuordnung bei. Soll eine ungebundene Version zurückkehren, zeigt Minimap diese Grenze und bietet eine separate ungebundene Kopie an.
- Bei beidseitigen Änderungen sehe ich die Ausgangsfassung, die lokale und die entfernte Änderung nebeneinander. Ich kann die lokale Fassung behalten, eine weitere übernehmen oder beide als Kopien sichern.
- Nach einer Zeitüberschreitung erst nachlesen, besonders vor erneutem POST. Bei unklarem Ergebnis keine automatische Wiederholung. Änderungen zwischen Lesen und Schreiben bleiben möglich. Den zurückgelesenen Stand prüfen.
- „Verbindung trennen“ behält lokale Daten. „Auf GitHub löschen“ zeigt Ziel und endgültigen Verlust der Historie und braucht eine eigene Bestätigung. Fehlender Zugriff, Drosselung und abgebrochene Seitenabrufe löschen keine lokale Fassung.

## A6 · Review am Rechner und am Handy

Am Rechner öffne ich „Artefakte“ am Ticket oder PR. Am Handy steht beim Testbericht zuerst „Veraltet · Basis geändert“, darunter die fehlgeschlagenen Fälle, dann der vollständige Bericht.
Ich kann nach Stand und Typ filtern, Versionen vergleichen und den Ursprung öffnen. Zurück führt an dieselbe Stelle im Review.
Das gekoppelte Gerät erhält nur freigegebene Inhalte über den Rechner. Konto, lokale Pfade und Zugangsdaten bleiben dort. Veröffentlichung und Löschung bleiben in der ersten Ausbaustufe am Rechner.

Markdown wird bereinigt, Links öffnen erst auf Wunsch. HTML und SVG erscheinen zuerst als Quelltext. Eine ausdrücklich gestartete interaktive Vorschau läuft isoliert ohne Netzwerk, Dateizugriff, Minimap-API oder Zugangsdaten.
Ist diese Trennung auf dem Gerät nicht gewährleistet, bleibt die Quellansicht. Importierter Inhalt startet weder Tests noch Agenten.

## Kleine, einzeln abnehmbare PRs

1. **A1** · Nordlicht ohne Git offline öffnen. Plan am Ticket und Bericht am lokalen PR nach Neustart unverändert wiederfinden.
2. **A2, A3** · Alle vier Typen lokal vergleichen. Nur die Basis ändern. Der Bericht wechselt auf „Veraltet“. Der alte Lauf bleibt lesbar.
3. **A6** · Auf dem Handy den fehlerhaften Umlaut-Test öffnen und zurückkehren. Ein HTML-Entwurf lädt weder externe Bilder noch Skripte beim Öffnen.
4. **A4** · Je einen PR und ein Issue nur lesend anbinden. Zwei Seiten, gleichnamige Einträge verschiedener Autoren sowie alte und ungebundene Fassungen zweimal importieren. Keine Duplikate.
5. **A4, A5** · Issue-Plan veröffentlichen, extern umbenennen, zurücklesen und die erste Fassung als neue speichern. Eine verlorene POST-Antwort erzeugt kein zweites Artefakt.
6. **A2, A4, A5** · PR-Bericht mit Bild an den geprüften Commit binden. Nach neuem Commit den alten Bericht finden. Bei fehlendem Upload-Recht bleibt das Bild lokal.
7. **A5** · Konflikt, Verbindungsabbruch und gelöschtes Ziel getrennt prüfen. Erst ein bestätigter Löschauftrag entfernt die gewählte entfernte Historie.
8. **A2, A5** · GitHub lehnt eine HTML-Datei mit HTTP 422 und `body exceeds the size limit` ab. Genau das geschah bei einem Versuch mit 1.247.736 Byte. Daraus folgt keine feste Obergrenze.
   Minimap behält das Original bytegetreu und bietet eine kleinere, als solche markierte Vorschau an. Ich prüfe die ausgelassenen Inhalte und entscheide erneut über den Upload.

## Gates

G1–G5 · Offen sind die Abnahme des Umfangs, der Bedienweg am Beispiel Nordlicht und die technische Prüfung der isolierten Vorschau.

## Quellen zum Abgleich

- [GitHub PR-Artefakte](https://docs.github.com/en/pull-requests/reference/pull-request-artifacts), [PR-REST](https://docs.github.com/en/rest/pulls/artifacts), [CLI-Erweiterung und Medien](https://github.com/github/gh-pr-artifact#markdown-attachments)
- [GitHub Issue-Artefakte](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/using-artifacts-with-issues), [Issue-REST](https://docs.github.com/en/rest/issues/artifacts), [Issue-CLI](https://cli.github.com/manual/gh_issue_artifact_create), [Mediengrenzen](https://github.com/cli/cli/blob/trunk/internal/attachments/userasset.go)
