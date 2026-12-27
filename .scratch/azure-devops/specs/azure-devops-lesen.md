# Azure DevOps lesen

Stand 23.12.2026 · Profil: komplex · Pull Request: [#336](https://github.com/MichaelKayos/Minimap/pull/336)

## Problem

Minimap zeigt Pull Requests und Checks nur für `github.com` (`src/main/pull-requests/records.ts`, `githubOf`; `src/main/adapters/github-cli/command.ts`, `GH_HOST`). Wer sein Projekt in Azure DevOps führt, sieht in Minimap weder dessen Backlog noch dessen Pull Requests und Pipelines. Annahme: Diese Nutzer wechseln dafür in den Browser. Wie viele es sind, ist unbekannt.

## Hypothese

Wir glauben, dass ein Entwickler mit verbundenem Azure-DevOps-Projekt drei Fragen in Minimap ohne Browser beantwortet: Welche Work Items sind offen? Welche Pull Requests warten? Warum ist die CI eines Pull Requests rot? Widerlegt ist sie, wenn er in einer beobachteten Sitzung für eine der drei den Browser braucht.

## Ziel

Ausgangswert: keine der drei Fragen geht in Minimap. Zielwert: alle drei, in einer Sitzung mit einem echten Nutzer und Projekt. Nutzer und Termin: unbekannt, weil es noch kein Projekt gibt (Entscheidung 9).

## Umfang

Kleinstes Inkrement: verbinden, Backlog als Markdown holen, Pull Requests in der bestehenden Ansicht mit denselben Aktionen wie bei GitHub, samt Policies und Pipeline-Läufen. Work Items werden nur gelesen.

Nicht enthalten: Work Items ändern oder anlegen; Pipelines starten oder wiederholen und ihre Protokolle (bei GitHub nur im GitHub-Kontrollzentrum); ein Kontrollzentrum für Azure DevOps; „Pull Request erstellen“ und Rückmeldungen aus dem Git-Bereich eines Chats (`nativeAction`); PRs, die der Autopilot auf GitHub findet (`remotePulls`); Azure DevOps Server (lokal betrieben).

## Anforderungen

- **A1** · muss · Azure DevOps ist eine eigene Kern-Erweiterung, die sich in der Liste der Erweiterungen abschalten lässt. · Quelle: Nutzer, 23.12.2026
- **A2** · muss · Ein Ordner lässt sich mit genau einem Azure-DevOps-Projekt verbinden (Organisation und Projekt) und wieder trennen. · Quelle: Nutzer, 23.12.2026 („verbundenes Azure DevOps Projekt“)
- **A3** · muss · Zugriffe laufen über die az CLI mit der Anmeldung des Nutzers. Minimap speichert kein Token. · Quelle: Nutzer, 23.12.2026 (az cli); kein Token: Vorschlag nach dem Vorbild von [ADR 0021](../../../docs/adr/0021-chat-git-und-github.md)
- **A4** · muss · Auf Klick holt Minimap die Work Items des Backlogs und legt sie als Markdown unter `.minimap/azure-devops/` ab. Ein erneuter Abruf aktualisiert sie. · Quelle: Nutzer, 23.12.2026
- **A5** · muss · Pull Requests des Repositorys aus `origin` erscheinen in der bestehenden PR-Übersicht und PR-Detailseite, wenn es zum verbundenen Projekt gehört. · Quelle: Nutzer, 23. und 24.12.2026 (Entscheidung 29)
- **A6** · muss · Zu einem Pull Request aus Azure DevOps zeigt Minimap Policies und Pipeline-Läufe mit ihrem Status als Wort. · Quelle: Nutzer, 23.12.2026 („CI und Status“); Status als Wort: `AGENTS.md`
- **A7** · muss · Work Items schreibt Minimap nie nach Azure DevOps. An Pull Requests schreibt es nur nach der Rückfrage im Fenster, nur die Vorgänge aus ADR 0058 und nur, wenn Konto, Repository und Commit direkt davor noch stimmen. · Quelle: Nutzer, 23.12.2026 (Backlog) und 24.12.2026 (Entscheidung 27)
- **A8** · muss · Bestehende PR-Datensätze mit GitHub bleiben ohne Änderung lesbar, und GitHub verhält sich wie bisher. · Quelle: abgeleitet aus „auf unserem bestehenden PR-Feature aufbauen“
- **A9** · muss · Fehlt die az CLI, ihre Erweiterung `azure-devops`, die Anmeldung oder das Recht am Projekt, nennt Minimap den Grund als Wort. Es installiert und konfiguriert nichts selbst. · Quelle: `AGENTS.md` (zurückhaltend gegenüber Werkzeugen)
- **A10** · soll · Abrufe beginnen nur mit einem Klick, bei einem PR auch mit seinem Öffnen wie bei GitHub, und lassen sich abbrechen. Während eines lesenden Abrufs bleiben Minimap und alle PRs bedienbar, und der letzte Stand bleibt mit Uhrzeit sichtbar. · Quelle: Messung im Dossier, [ADR 0036](../../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md)
- **A11** · muss · Minimap übergibt az als Organisation nur `https://dev.azure.com/<name>`, und nur für eine Verbindung, die der Nutzer auf diesem Rechner bestätigt hat. · Quelle: Review 23.12.2026, Befund 2; Wortlaut nach dem zweiten Review, weil az selbst weitere Microsoft-Dienste anspricht
- **A12** · muss · Ein Pull Request verhält sich gleich, ob er von GitHub oder Azure DevOps kommt: dieselben Reiter, Aktionen, Rückfragen, Sperren und Filter. Eine Kennung nennt die Plattform als Wort. · Quelle: Nutzer, 24.12.2026 (Entscheidung 26)
- **A13** · muss · Hat das Projekt mehrere Teams, wechselt ein Umschalter in der Backlog-Ansicht zwischen ihren Backlogs. · Quelle: Nutzer, 25.12.2026

## Entwurf

Grundlage: [ADR 0057](../../../docs/adr/0057-azure-devops-lesen-ueber-die-az-cli.md) (angenommen) und [Was die az CLI liefert](../research/azure-devops-lesen/az-cli.md). Kein Aufruf wurde an einer echten Organisation geprüft (Entscheidung 9).

**Zugang** (A3, A7, A9). Port `AzureDevOps` unter `core.ports` der Erweiterung, Adapter `src/main/adapters/azure-cli/`. Der Port kennt nur benannte lesende Vorgänge; die schreibenden an Pull Requests stehen in einem eigenen Port (ADR 0058). Der Adapter startet az ohne Shell aus festen Orten, unter Windows `python.exe -X utf8 -IBm azure.cli`, sonst `az`; Arbeitsordner ist der Nutzerordner, nie das Projekt. Immer dabei: `--org`, `--project` (wo es ihn gibt), `--detect false`, `--output json`, `AZURE_EXTENSION_USE_DYNAMIC_INSTALL=no`, Telemetrie aus. Zeitgrenze 90 s je Aufruf, höchstens zwei Aufrufe zugleich, Abbrechen beendet az samt Kindprozessen. An az gehen nur aufgezählte Umgebungsvariablen: System- und Nutzerordner, `PATH`, `AZURE_CONFIG_DIR`, `AZURE_EXTENSION_DIR`, `AZURE_DEVOPS_EXT_CONFIG_DIR`, unter Linux `DBUS_SESSION_BUS_ADDRESS` und `XDG_RUNTIME_DIR`, Proxy und Zertifikate (`HTTPS_PROXY`, `NO_PROXY`, `REQUESTS_CA_BUNDLE`) und, wenn gesetzt, `AZURE_DEVOPS_EXT_PAT`; keine davon steht je in Protokoll oder Fehlertext. Bodys für `invoke` stehen in einer privaten Datei unter den App-Daten und werden danach gelöscht. Antworten liest Valibot. az ersetzt einen Wert, der mit `@` beginnt, durch den Inhalt der genannten Datei, auch in `--project=@pfad` und `project=@pfad` (lokal nachgestellt). Darum lehnt der Adapter jeden Wert von außen ab, der mit `@` beginnt. Antworten sind auf 32 MB je Aufruf begrenzt, darüber gilt `unavailable`. Eine Ablehnung der Anmeldung (401, auch ein abgelaufenes Token) gilt als `signed-out`. Gründe: `program-missing`, `extension-missing`, `signed-out`, `not-found-or-denied` (ein Grund, weil der Dienst beides nicht trennt), `timeout`, `cancelled`, `too-many`, `unavailable`.

**Verbindung** (A2, A11). `.minimap/azure-devops/connection.json` mit `version`, `organization` und `project`, im Repository geteilt, ohne Konto und Geheimnis. az schickt die Anmeldung an jede Adresse, die es als `--org` bekommt (`services.py`, `get_base_url`). Darum:

- `organization` ist nur der Name (Buchstaben, Ziffern, Bindestrich), nie eine Adresse. Der Adapter baut `https://dev.azure.com/<name>` selbst. Aus `origin`, auch in der Form `visualstudio.com`, übernimmt Minimap nur Name, Projekt und Repository.
- `project` hat ein eigenes Schema: 1 bis 64 Zeichen, kein `@` am Anfang, keine Steuerzeichen und keines der Zeichen, die Azure DevOps in Projektnamen verbietet. Ein ungültiger Wert gilt als keine Verbindung.
- Während der Probe steht „Verbindung wird geprüft“ mit „Abbrechen“ da. Scheitert sie oder wird sie abgebrochen, bleibt weder Datei noch Bestätigung.
- Eine Verbindung gilt auf einem Rechner erst nach Bestätigung. Sie nennt Organisation und Projekt und die Folge für das Repository (Entscheidung 6). Gemerkt wird sie in den App-Daten für Ordner, Organisation und Projekt; ändert sich eines davon, etwa nach einem Pull, fragt Minimap neu. Ohne Bestätigung startet kein az-Aufruf mit `--org`.
- Minimap schreibt die Datei erst nach einer gelungenen Probe am Projekt. Trennen löscht diese Datei und die Bestätigung auf diesem Rechner; das Abbild bleibt liegen. Die Seite zeigt nur Dateien der aktuellen Verbindung, nach dem Trennen also keine.

**Backlog** (A4, A10). Ein Abruf liest Zustände je Typ, dann die Felder des Projekts, dann IDs, dann Pakete zu 200, und schreibt erst, wenn alles gelesen ist. Je Work Item eine Datei `.minimap/azure-devops/backlog/<id>.md` mit Herkunft (`source: azure-devops`, Organisation, Projekt), ID, Titel, Typ, Status, Kategorie, übergeordneter ID, Zuständig (nur Anzeigename; ist er selbst eine Mailadresse, bleibt das Feld leer), Iteration, Bereich, Adresse, Revision, `schema_version` und Prüfsumme im Frontmatter, darunter Beschreibung und Abnahmekriterien. Grenze 2000 Work Items, darüber `too-many` statt eines stillen Teilstands.

- Es gibt keine Indexdatei. Eigene Dateien erkennt Minimap am Frontmatter (Herkunft, Verbindung, ID gleich Dateiname); andere fasst es nie an. Ist `<id>.md` für ein offenes Work Item belegt, aber nicht zuordenbar (Merge-Konflikt, frühere Verbindung, neuere `schema_version`), nennt Minimap die Datei, und der Abruf gilt als unvollständig. Der Zeitpunkt des Abrufs steht in den App-Daten, damit ein Abruf ohne Änderungen nichts im Repository ändert.
- Entfernt wird nur, was Azure DevOps ausdrücklich als `Completed` oder `Removed` meldet. Rechte gelten je Bereich, also kann ein Work Item für eine Person nur unsichtbar sein. Minimap liest darum die IDs, die in der Abfrage fehlen, in eigenen Paketen nach; was dann nicht zurückkommt, bleibt liegen und wird als „nicht mehr sichtbar“ genannt.
- Reihenfolge: neue und geänderte Dateien schreiben, danach erledigte entfernen. Nach einem Abbruch stellt der nächste Abruf den Stand her.
- Je Ordner läuft ein Abruf, über alle Fenster. Direkt vor dem Schreiben prüft Minimap die Verbindung erneut; jedes Schreiben und Entfernen nutzt `expect` mit dem gelesenen Stand der Datei. Hat sich etwas geändert, wird die Datei nicht angefasst und genannt.
- Von Hand geändert ist eine Datei, deren Prüfsumme abweicht: über die ganze Datei ohne die Zeile der Prüfsumme, mit `\n` als Zeilenende. Minimap nennt diese Dateien und fragt, bevor es sie überschreibt oder entfernt.
- Teams (A13): Neben den Work Items liest der Abruf die Teams des Projekts, je Team Bereiche und Backlog-Iteration. Scheitert das, gelingt der Abruf trotzdem; der letzte Stand der Teams bleibt, und der Grund steht über der Liste. Ein einzelnes Team, das sich nicht lesen lässt oder nicht über Bereiche getrennt ist, steht als „nicht lesbar“ in der Auswahl. Eltern aus anderen Teams bleiben sichtbar, mit „Nicht im Team“, und zählen nicht mit.
- Der Index für Markdown-Verweise (`src/main/explorer/markdown-index.ts`, höchstens 5000 Dokumente) lässt `.minimap/azure-devops/backlog/` aus. Textsuche und Dateiliste zeigen die Dateien.
- Ein Abruf ändert die Arbeitskopie des offenen Ordners. Wie bei jeder Änderung gilt sie bis zum Commit als geändert, und Freigabe oder lokaler Merge eines PRs aus dieser Arbeitskopie warten so lange.
- HTML wird im Hauptprozess ohne neues Paket in einfaches Markdown gewandelt (Absätze, Überschriften, Listen, Links mit `http(s)`, Code, fett, kursiv; alles andere als Text). Bilder werden Links, nichts wird nachgeladen. Auch vorhandenes Markdown geht durch denselben Filter für rohes HTML. Ist das Format eines Feldes unbekannt, entscheidet, ob der Text HTML-Tags enthält. Die API-Version steht fest im Adapter (7.1). Titel, Bereich, Iteration und Name sind ebenso fremd: Sie gehen durch denselben Filter und nur über den YAML-Serialisierer ins Frontmatter. Eine Zeile über dem Text kennzeichnet den Inhalt als aus Azure DevOps übernommen.
- Seite „Azure DevOps“ im Ribbon: Liste mit Hierarchie, Typ und Status als Wort, Filter, Stand mit Uhrzeit, „Abrufen“ und „Abbrechen“; ein Klick öffnet die Datei. Sie liest nur Dateien, geht also ohne Netz, ohne az und ohne Bestätigung; die Bestätigung braucht erst „Abrufen“. Liegen Dateien vor, die dieser Rechner nie abgerufen hat, steht statt der Uhrzeit „Auf diesem Rechner noch nicht abgerufen“. Work Items mit einem Elternteil außerhalb der Liste stehen auf oberster Ebene.

**Pull Requests** (A5 bis A8, A10, A12). Grundlage: [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md). Fundliste der betroffenen Stellen: [Stand nach #324](../research/azure-devops-lesen/pull-requests-nach-324.md), Abschnitte 1, 2 und 4.

- **Modell:** `PullRequest.platform` mit `kind`, Repository, Nummer, Adresse, Entwurf, Head, Labels, Autor und `signals`. Bei Azure DevOps ist das Repository `organisation/projekt/repository`. Ein PR ist über Plattform, Repository und Nummer eindeutig. Gespeicherte Profile und Datensätze mit `github` werden beim Lesen übersetzt. Im Profil bleibt `github` für GitHub stehen, damit eine ältere Fassung es weiter lesen kann; Azure-PRs stehen dort unter einem eigenen, optionalen Schlüssel; Datensätze mit GitHub ändern sich beim Schreiben nicht.
- **Welche Plattform:** `origin` entscheidet, es gibt also je Ordner höchstens eine. Azure DevOps gilt, wenn die Erweiterung an, die Verbindung bestätigt und `origin` ein Repository dieses Projekts ist. Ein Ordner mit GitHub-`origin` und Azure-Verbindung (Entscheidung 8) zeigt GitHub-PRs und das Azure-Backlog. Der Knopf heißt nach der Plattform.
- **Liste:** offene PRs und die letzten 200 abgeschlossenen oder verworfenen. Fehlt ein gekoppelter PR darin, liest Minimap ihn einzeln nach. Nummern stehen als `#` bei GitHub und `!` bei Azure DevOps, dazu die Kennung als Wort. „Meine“ vergleicht mit dem angemeldeten Konto der Plattform.
- **Details:** dieselben sechs Reiter. Der lokale Vergleich erscheint zuerst, die Plattform folgt; ein Wechsel des PRs bricht den Abruf ab. Der Einzelabruf bringt die volle Beschreibung. GitHub liefert den Diff auch ohne lokale Commits, Azure DevOps über az nicht. Fehlen sie, steht „Diff nicht verfügbar“ da, mit „Commits holen“ (Git, nur auf Klick, ohne einen Branch zu ändern; Entscheidung 32). Ohne Diff lehnt der Hauptprozess die Freigabe ab.
- **Sperre und Abbruch:** Abgleich und Details bekommen eigene Anfragen mit `cancel`; das Signal reicht bis in den Adapter, auch bei `gh`. Sie laufen außerhalb der Projektsperre `busy`, und im Fenster sperrt `saving` nur noch schreibende Aktionen. Hat sich der Stand seit Beginn eines Abgleichs geändert, wird sein Ergebnis verworfen und als veraltet gemeldet. Schreibende Vorgänge halten die Sperre, aber die Liste bleibt lesbar.
- **Ausgang unbekannt:** Schreiben lässt sich nach dem Senden nicht abbrechen. Bleibt die Antwort aus, gilt der Grund `maybe-written`, nie `timeout`. Minimap liest vor jedem Schreiben beim Dienst nach, ob es schon geschehen ist, auch nach einem Neustart; gemerkt wird nichts (Entscheidung 37). Ein Merge im Hintergrund steht als „wird abgeschlossen“ da.
- **Konto:** Verglichen wird die ID der Person, gezeigt ihr Anzeigename. Mailadressen kommen weder in den Datensatz noch in eine Meldung. Ohne belegtes Konto schreibt Minimap nicht, und „Meine“ nennt den Grund. Das Konto kommt über `az rest` (Entscheidung 34).
- **Base:** ist die Spitze des Ziel-Branches beim Dienst, nicht `lastMergeTargetCommit`. Freigabe und Merge binden Head und Base; bewegt sich eines davon, ist die Freigabe veraltet.
- **Werte aus `origin` und Datensatz:** Das Repository bekommt ein eigenes Schema (kein `/`, kein `@` am Anfang, keine Steuerzeichen). Verglichen werden die geprüften Teile, ohne Groß- und Kleinschreibung. Die Adresse baut Minimap selbst.
- **Checks:** ein gemeinsamer Typ mit Name, Pflicht und Zustand als Wort, an derselben Stelle für beide. `checksPassed` gilt nach der Regel von GitHub: mindestens ein Check, und alle sind bestanden. Bei Azure DevOps zählen Policies, externe Status und je Pipeline nur der neueste Lauf zum aktuellen `lastMergeCommit`. Hat eine Pipeline nur ältere Läufe, ist sie „veraltet“ und nicht bestanden.

| Azure DevOps | Zustand |
| --- | --- |
| Policy `approved`; Lauf `succeeded`; Status `succeeded` | bestanden |
| Policy `rejected`, `broken`; Lauf `failed`, `partiallySucceeded`, `canceled`; Status `failed`, `error` | fehlgeschlagen |
| Policy `queued`, `running`; Lauf nicht `completed`; Status `pending` | läuft |
| Policy oder Status `notApplicable` | zählt nicht mit |
| fehlende oder unbekannte Angabe | unbekannt, nicht bestanden |

Nennt eine Policy den Build eines Laufs, erscheint beides als ein Check.

- **Felder:**

| Bei GitHub | Bei Azure DevOps |
| --- | --- |
| Zuweisungen aus `assignees`, ersetzen die lokalen | gibt es nicht; die lokalen bleiben, auch nach dem Koppeln |
| Stufe, `blocked`, `done`, `contributor:…` aus Labels | dieselben Regeln über das Feld `labels` |
| angefragtes Review | der Nutzer ist Reviewer ohne Stimme (`vote` 0) |
| Änderungen gewünscht | eine Stimme von -5 oder -10 |
| offene Threads | Threads mit `active` oder `pending`; nur nach dem Öffnen des PRs, davor unbekannt |
| geschlossen, gemergt | `abandoned`, `completed` |
| Verweis `#12` in Blockern | `!12` |

- **Koppeln:** ausdrücklich, wie bei GitHub, und nicht bei PRs aus Forks. Der Datensatz bekommt einen Block `azure_devops`. Er bleibt immer die Plattform des PRs. Passt sein Repository nicht zu `origin` oder ist die Verbindung nicht bestätigt, geht kein Aufruf hinaus, und Merge, Push und „extern integriert“ sind gesperrt; lokal gemergt wird er nie. Ältere Fassungen von Minimap überlesen den Block und würden lokal mergen. Darum bekommt ein so gekoppelter Datensatz `schema_version: 4` (Entscheidung 31): Ältere Fassungen melden ihn als ungültig. Alle anderen bleiben bei 3.
- **Merge:** der Ablauf von GitHub (Freigabe, keine offenen Befunde, keine Blocker, Checks bestanden, Commits unverändert). „Squash“ ist `squash`, „Merge“ ist `noFastForward`. Der Dienst kann im Hintergrund abschließen: Als gemergt gilt der PR erst, wenn eine Antwort `completed` meldet.
- **Kommentare:** Vor dem Senden sucht Minimap denselben Text desselben Kontos: bei einer Antwort im Thread, bei einem neuen Kommentar unter den ersten Kommentaren aller Threads. Gefundenes sendet es nicht noch einmal.
- **Grenzen der Plattform** stehen als Grund da, bevor etwas gesendet wird, beim Veröffentlichen auch vor dem Push: Azure DevOps nimmt höchstens 4000 Zeichen Beschreibung; gekürzt wird nicht (Entscheidung 33).
- **Erweiterung aus:** Der letzte Stand und die Kennung gekoppelter PRs bleiben. Alles, was Azure DevOps braucht, auch der Merge, nennt den Grund. Ein gekoppelter PR wird nie ersatzweise lokal gemergt.
- **GitHub-Kontrollzentrum:** zeigt und zählt nur GitHub-PRs. Das Git-Kontrollzentrum zeigt die PRs der Plattform wie bisher die von GitHub; ohne geladenen CI-Stand zählt ein PR als unbekannt.
- **Gründe:** `prReasons` bekommt `program-missing`, `extension-missing`, `signed-out`, `not-found-or-denied`, `timeout`, `cancelled`, `too-long` und `maybe-written`.

**Alternativen.** Azure DevOps neben GitHub mit abgeleiteter Zuordnung und Merge-Sperre (bis 24.12.2026 der Entwurf): entfällt mit Entscheidung 26. `az boards query`: kappt still bei etwa 1000. Weitere in ADR 0057 und 0058.

## Entscheidungen

1. Das erste Inkrement liest das Backlog nur · keine Konfliktregeln nötig, Schreiben folgt eigens · Nutzer, 23.12.2026 · betrifft A4, A7
2. Pull Requests lesen, dazu CI und Status; Veröffentlichen und Abschließen folgen später · Nutzer, 23.12.2026 · betrifft A5, A6, A7 · **ersetzt durch 26 und 27**
3. Das Backlog liegt versioniert unter `.minimap/azure-devops/` · getrennt vom Board, im Team geteilt · Nutzer, 23.12.2026 · betrifft A4. Folge: Inhalte der Work Items landen im Git-Repository, bei einem öffentlichen Repository öffentlich.
4. Start von `main`, nicht auf #324 · unabhängig vom Ausgang dort · Nutzer, 23.12.2026 · betrifft A5
5. Der Abruf holt zuerst alle offenen Work Items des Projekts; Team-Backlogs und gespeicherte Abfragen folgen später · kleinster nützlicher Umfang · Nutzer, 23.12.2026 (F1) · betrifft A4 · **Team-Backlogs seit 38; der Abruf holt weiter das ganze Projekt**
6. Vor dem ersten Abruf fragt Minimap nach und nennt die Folge: Work Items kommen als Dateien ins Repository · Inhalte können vertraulich sein · Nutzer, 23.12.2026 (F2) · betrifft A4
7. Das Backlog bekommt eine einfache Listenseite mit Hierarchie und Status · in Dateien allein schlecht zu sehen · Nutzer, 23.12.2026 (F3) · betrifft A4
8. Ein Ordner darf ein GitHub-Repository und zugleich ein Azure-DevOps-Projekt haben · Nutzer, 23.12.2026 (F4) · betrifft A2, A5
9. Es gibt vorerst kein Testprojekt. Gebaut wird gegen Fixtures nach der Dokumentation von Microsoft; die Prüfung am echten Projekt ist ein eigenes Ticket für einen Menschen, und bis dahin gilt die Anbindung als nicht am echten Dienst geprüft · Nutzer, 23.12.2026 (F5: kein Testprojekt), Vorgehen: Vorschlag · betrifft A3 bis A6, A9
10. Verbindung und Backlog werden zuerst gebaut; die Tickets zu Pull Requests und CI warten auf den Merge von #324 · sonst entstehen dieselben Umbauten zweimal · Nutzer, 23.12.2026 · betrifft A5, A6. Ist #324 noch offen, wenn Ticket 05 fertig ist, wird neu entschieden.
11. Die Verbindung zum Azure-PR wird abgeleitet statt im Datensatz gespeichert · eine Stelle weniger, Datensätze bleiben gleich · Nutzer, 23.12.2026 · betrifft A5, A8 · **ersetzt durch 28**
12. Eine Verbindung braucht je Rechner eine Bestätigung, und die Adresse ist fest `dev.azure.com` · sonst kann ein fremdes Repository die Anmeldung umleiten · Nutzer, 23.12.2026, nach dem Review · betrifft A11
13. PRs anderer Repositories desselben Projekts werden gezeigt, zählen aber nicht bei Branch-Regeln · Nutzer, 23.12.2026, nach dem Review · betrifft A5 · **ersetzt durch 29**
14. Der Clickdummy entsteht, obwohl der Nutzen noch nicht belegt ist · er kostet wenig und braucht kein Azure-Projekt · Nutzer, 23.12.2026 · betrifft G1, G2
15. Grenze 2000 Work Items je Abruf, Filter „Meine“ nur für GitHub · Nutzer, 23.12.2026 · betrifft A4, A5 · **„Meine“ gilt seit 26 für beide**
16. Oberfläche nach dem abgenommenen [Clickdummy](../prototype/azure-devops-lesen/README.md): Azure-PRs stehen mit `!Nummer` in derselben Liste wie GitHub-PRs, und „Behalten“ oder „Überschreiben“ gilt für alle von Hand geänderten Dateien zusammen · Nutzer, 23.12.2026 · betrifft A2, A4, A5, A6
17. Offen bis vor Ticket 06: was Entwicklung, Diskussion, Review und Historie bei einem Azure-PR zeigen · hängt vom Stand nach #324 ab · Vorschlag, dem Nutzer am 23.12.2026 genannt · betrifft A5 · **beantwortet durch 26**
18. Die Seite zeigt vorhandene Backlog-Dateien auch ohne Bestätigung und ohne az; beim Verbinden steht die laufende Prüfung mit „Abbrechen“ da · sonst sähe ein zweiter Rechner das geteilte Backlog nicht · Nutzer, 23.12.2026, nach dem zweiten Review · betrifft A2, A4
19. Gebaut wird, obwohl kein Nutzer mit Azure-Projekt den Bedarf belegt (G1, G2 übersprungen); das Verhalten am echten Dienst bleibt ungeprüft, bis es ein Testprojekt gibt · Nutzer, 23.12.2026 · betrifft alle
20. Tickets 02 bis 05 werden nacheinander gebaut, 06 und 07 warten auf #324 · Nutzer, 23.12.2026
21. Bei Bugs steht auch der Text aus „Repro Steps“ in der Datei · viele Prozesse führen den Text dort statt in der Beschreibung · Nutzer, 23.12.2026 · betrifft A4
22. „Azure DevOps“ steht im Ribbon nach „Pull Requests“, mit dem Symbol `ticket` · Nutzer, 23.12.2026 · betrifft A2
23. Nach „Behalten“ fragt Minimap zu einer von Hand geänderten Datei erst wieder, wenn sich das Work Item in Azure DevOps ändert; gemerkt wird das je Rechner · sonst fragt jeder Abruf neu · Nutzer, 23.12.2026 · betrifft A4
24. Auch bei einer unbestätigten Verbindung steht der Stand über der Liste, etwa „Auf diesem Rechner noch nicht abgerufen“ · sonst ist nicht zu sehen, wie alt sie ist · Nutzer, 23.12.2026, weicht vom Clickdummy ab · betrifft A4
25. Eine unbestätigte Verbindung lässt sich mit „Trennen“ verwerfen · sonst bleibt ein falsches Projekt aus dem Repository stehen · Nutzer, 23.12.2026, weicht vom Clickdummy ab · betrifft A2
26. Die PR-Implementierung wird so erweitert, dass sie GitHub und Azure DevOps trägt. Ein PR verhält sich für den Nutzer immer gleich, mit denselben Reitern, und trägt eine Kennung, ob er von GitHub oder Azure DevOps kommt · Nutzer, 24.12.2026 · betrifft A5, A6, A8, A12
27. Azure DevOps kann an Pull Requests dasselbe schreiben wie GitHub: veröffentlichen, kommentieren, Beschreibung übertragen, mergen. Work Items bleiben nur lesend (1) · Nutzer, 24.12.2026 · betrifft A7, A12
28. Ein lokaler PR wird wie bei GitHub ausdrücklich gekoppelt; „ungeklärt“ und die Sperre des lokalen Merges entfallen · Nutzer, 24.12.2026 · betrifft A5, A8
29. Gezeigt werden nur PRs des Repositorys aus `origin`, wie bei GitHub · Nutzer, 24.12.2026 · betrifft A5
30. Der Pull Request wird erst gemergt, wenn das Schreiben an einem echten Testprojekt geprüft ist · Nutzer, 24.12.2026 · betrifft A7, Ticket 08 · **was dafür genügt, steht in 44**
31. Ein mit Azure DevOps gekoppelter Datensatz bekommt `schema_version: 4` · ältere Fassungen würden ihn sonst für ungekoppelt halten und lokal mergen · hingenommene Grenze: Liegt in einem anderen Worktree noch eine ungekoppelte Kopie, nimmt eine ältere Fassung diese und kann lokal mergen (Nutzer, 25.12.2026, ADR 0058) · Nutzer, 24.12.2026 · betrifft A7, A8
32. Fehlen Commits lokal, holt Minimap sie auf Klick mit Git; ohne Diff keine Freigabe · sonst ließen sich PRs von anderen nicht prüfen · Nutzer, 24.12.2026 · betrifft A5, A12
33. Eine Beschreibung über 4000 Zeichen lehnt Minimap vor dem Senden ab, statt sie zu kürzen · Nutzer, 24.12.2026 · betrifft A7, A12
34. Das Konto liest Minimap mit `az rest` (`connectionData`) und nur, wenn dieselbe Anmeldung ein Projekt lesen kann: Genau dann nimmt auch `az devops` sie. Wer nur ein persönliches Zugriffstoken nutzt, kann lesen, aber nicht schreiben · `az devops invoke` findet `connectionData` nicht (am Dienst geprüft) · Nutzer, 24.12.2026 · betrifft A7, A8
35. Zum Prüfen gibt es ein privates Testprojekt mit Beispieldaten · ersetzt „vorerst kein Testprojekt“ in 9 · Nutzer, 24.12.2026 · betrifft A3 bis A9
36. Geschrieben wird mit `az rest`, nicht mit `az devops invoke`: So schreibt immer das Konto, das Minimap direkt davor gelesen hat · am Testprojekt geprüft mit Thread, Antwort und Beschreibung · 24.12.2026 · betrifft A7
37. Vor jedem Schreiben liest Minimap nach, ob der Text schon beim Dienst steht, wie bei GitHub; ein eigener Merker im Profil entfällt · gilt so auch nach einem Absturz · ändert ADR 0058 · Nutzer, 24.12.2026 · betrifft A7
38. Die Backlog-Ansicht bekommt einen Umschalter für die Backlogs der Teams, als Auswahlliste „Team · Alle“ vor Typ und Status; „Abrufen“ holt weiter alle offenen Work Items des Projekts, höchstens 2000 · Umschalten geht so sofort und ohne az · Nutzer, 25.12.2026 · betrifft A4, A13 · Teil dieses Pull Requests
39. Zum Backlog eines Teams gehört jedes offene Work Item aus seinen Bereichen und unter seiner Backlog-Iteration, gleich welcher Art. Azure DevOps blendet auf seiner Backlog-Seite zusätzlich Ebenen und Aufgaben aus; das macht Minimap nicht nach · sonst fehlten Work Items, die „Alle“ zeigt · Nutzer, 25.12.2026 · betrifft A13
40. Der Abruf liest höchstens 50 Teams, darüber nur „Alle“ mit dem Grund · jedes Team kostet zwei Aufrufe, drei Teams dauerten am Testprojekt 15 s · Nutzer, 25.12.2026 · betrifft A13
41. Teams und Wahl merkt sich Minimap je Ordner auf diesem Rechner, nicht im Repository. Wer das Backlog nur über Git bekommt, sieht den Umschalter nach dem ersten eigenen Abruf · Nutzer, 25.12.2026 · betrifft A13
42. Sieht der Abgleich der App zuerst, dass ein gekoppelter PR bei Azure DevOps gemergt ist, trägt er Zustand und Zeit in den Datensatz ein; `sync-prs` lernt Azure DevOps nicht · so braucht es keinen zusätzlichen Schritt · Nutzer, 25.12.2026 · betrifft A8, Ticket 13
43. Fastlane, Anspruch eines Rechners und regelmäßiges Lesen bei Azure-PRs kommen als eigenes Ticket 15 nach diesem Pull Request · er ist schon sehr groß · Nutzer, 25.12.2026 · betrifft A12
44. Vor dem Merge genügt, dass die schreibenden Vorgänge am Testprojekt unter Windows gelingen und Minimap danach über az dasselbe liest. Der echte `git push` bleibt eine bekannte Grenze. az auf macOS, ein Konto ohne Leserecht und die Sitzung mit einem Nutzer kommen nach dem Merge in Ticket 16 · es gibt dafür keine Logins und keinen Mac · Nutzer, 25.12.2026 · betrifft A7, A9, Ticket 08

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-23 | nicht erfüllt | Review | Problem ist Annahme, kein betroffener Nutzer genannt |
| G2 | 2026-12-23 | nicht erfüllt | Review | Hypothese danach beobachtbar gefasst; Nutzer und Termin fehlen |
| G3 | 2026-12-23 | nicht erfüllt | 2. Review | A11 und „nicht mehr offen“ danach neu gefasst |
| G4 | 2026-12-23 | nicht erfüllt | 2. Review | Clickdummy abgenommen; zwei Zustände fehlten und sind ergänzt (Entscheidung 18), vom Nutzer am 23.12.2026 bestätigt |
| G5 | 2026-12-23 | nicht erfüllt | 2. Review | Architektur trägt; Lücken bei `project` und beim Abgleich danach im Entwurf geschlossen. ADR 0057 vom Nutzer am 23.12.2026 angenommen |
| G3 | 2026-12-24 | nicht erfüllt | 3. Review | Pull Requests nach Entscheidung 26: Checks, Konto, Base und Felder waren offen, danach festgelegt; nicht erneut geprüft |
| G4 | 2026-12-24 | nicht erfüllt | 3. Review | Schutz vor lokalem Merge widersprüchlich, danach geschlossen; Entscheidungen 31 bis 33 vom Nutzer am 24.12.2026 bestätigt |

Einstieg: Phase Lösung (Nutzer, 23.12.2026). Review durch einen Agenten ohne Vorwissen am Stand `fae51894e`: 2 Befunde P0, 10 P1, 6 P2.

Zweites Review durch einen anderen Agenten ohne Vorwissen am Stand `62e015eae`: 0 Befunde P0, 9 P1, 17 P2, danach in Plan, Tickets und Clickdummy eingearbeitet. Die beiden danach offenen P2 (`main` einarbeiten, Status der Tickets) sind vor Ticket 02 erledigt. Es gab kein drittes Review.

Drittes Review, nur Pull Requests, durch einen Agenten ohne Vorwissen am Stand `8798b71e3`: 1 Befund P0, 9 P1, 5 P2, danach in Plan, ADR 0058 und Tickets eingearbeitet, nicht erneut geprüft. Der Nutzer hat ADR 0058 und die Entscheidungen 31 bis 33 am 24.12.2026 bestätigt und den Bau von 09, 12, 06 und 07 freigegeben. Offen bleibt der Weg zum Konto.
