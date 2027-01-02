# Factory am Backlog

Stand 28. Dezember 2026 · Entscheidungen F1 bis F5 getroffen, in Tickets geschnitten, nichts gebaut.

## Wunsch im Wortlaut

Nutzer, 28.12.2026: „Auf der Remote Control Work Backlog View möchte ich einen Factory Button in der Top Row haben. Hier kann ich deterministisch das Delivery System vorbereiten und dann an eine Inbox den ersten Prompt an das Delivery Team absenden. Das Aufsetzen soll deterministisch, prozessual, data-driven geschehen und auf dem Workflow System aufbauen. Das Delivery Team ist dafür zuständig das Work Backlog abzuarbeiten und entweder in main zu mergen oder items zu closen. Das Delivery Team ist auch für aktuelle Dokumentation im Feature Backlog zuständig. Das inkludiert das aktuelle und korrekte setzen des gültigen status bei tickets. Wenn die Factory aufgesetzt ist kommt der User auf eine Factory View wenn er zukünftig auf den Button klickt. Auf der Factory View sieht der User einen Fortschrittsbericht und kann das System pausieren oder ändern“

## Problem

Ein Team aus mehreren Sessions entsteht heute von Hand: Der Nutzer oder eine Session gibt jeder Rolle ihren Prompt, und der Fortschritt steht verteilt in Kanal, Tickets und Chats. Beobachtet am 28.12.2026 an diesem Projekt.

## Hypothese

Annahme: Richtet ein fester Ablauf das Team ein und zeigt eine Ansicht den Fortschritt, startet und überblickt der Nutzer ein Team vom Handy aus, ohne an den Rechner zu gehen.

## Ziel

Von „keine Factory“ bis zum ersten Auftrag braucht es nur das Handy und die Prompts für Rollen außerhalb von Minimap. Eine Messgröße ist noch offen; der Probelauf (05) liefert die erste.

## Anforderungen

- **A1** · muss · Im Backlog von Remote Control steht oben ein Knopf „Factory“. Ohne eingerichtete Factory öffnet er die Einrichtung, sonst die Factory-Ansicht.
- **A2** · muss · Die Einrichtung ist ein veröffentlichter Workflow. Jeder Schritt ist festgelegt, wiederholbar und steht im Laufjournal; kein Agent entscheidet dabei etwas.
- **A3** · muss · Was entsteht, folgt aus Daten: Version des Delivery Systems, Teamdatei, Grenzen. Gleiche Angaben ergeben dasselbe Team.
- **A4** · muss · Bricht die Einrichtung ab, nennt sie den Schritt und den Grund und setzt dort fort, ohne etwas doppelt anzulegen.
- **A5** · muss · Nach der Einrichtung schreibt der Nutzer den ersten Auftrag; er geht im Wortlaut an die Inbox des Teams.
- **A6** · muss · Das Team arbeitet das Backlog der Pull Requests ab. Jeder Eintrag endet gemergt in `main` oder geschlossen mit Grund.
- **A7** · muss · Das Team hält das Feature Backlog aktuell: Beschreibungen, Status und Spalte der Tickets stimmen mit dem Code in `main` überein.
- **A8** · muss · Die Factory-Ansicht zeigt den Fortschritt: erledigt, in Arbeit, wartet auf dich, je mit Beleg und Zeitpunkt; dazu, was seit dem letzten Besuch gemergt und geschlossen wurde.
- **A9** · muss · Pausieren hält neue Arbeit an und bricht laufende nicht ab. Der Zustand steht als Wort da; Fortsetzen macht dort weiter.
- **A10** · muss · Ändern wirkt auf Rollen, Grenzen und Version und zeigt vorher, was sich ändert.
- **A11** · muss · Das Handy braucht für Einrichten, Pausieren und Ändern ein eigenes erteiltes Recht. Lesen darf jedes gekoppelte Gerät.
- **A13** · muss · Ein Team mischt lokale Sessions, Cloud-Sessions und mehrere Anbieter. Einrichtung, Fortschritt, Pause und Ändern gelten für alle gleich; was sich bei einer Rolle nicht durchsetzen lässt, steht als Wort dabei.
- **A12** · soll · Eingerichtete Factory und Fortschritt sind auch ohne Minimap aus den Dateien des Projekts lesbar.

## Was es schon gibt

| Baustein | Heute | Lücke |
| --- | --- | --- |
| Einrichten | `team.mjs pruefen`, `einrichten`, `erneuern` legen Branches, Aufträge, Dokumente und Kanal aus einer Teamdatei an, wiederholbar und ohne Agent. | Kennt je Rolle Cloud oder kopierten Prompt, aber keine lokale Session in Minimap. Noch nie mit echten Sessions erprobt. |
| Workflow-System | Feste Schritte, Laufjournal, Pause, Wiederholen, veröffentlichte Fassungen. | Es gibt keinen Workflow, der ein Team einrichtet. Ob sich ein Lauf vom Handy starten lässt, ist nicht geprüft. |
| Handy | Backlog mit offenen Pull Requests; Sessions starten und Inbox mit eigenem Recht. | Kein Knopf, keine Factory-Ansicht. Merge geht dort bewusst nicht. |
| Abarbeiten | Autopiloten übernehmen Pull Requests; ein Anspruch je Rechner verhindert doppelte Arbeit (ADR 0052). | Factory und Autopilot dürfen sich nicht denselben Pull Request nehmen. |

## Entscheidungen

- **F1 · Mergen durch das Team** · Nutzer, 28.12.2026 („mach freigabe“ auf die Frage, ob das Team nach diesen Regeln selbst nach `main` mergen darf): Das Team einer Factory mergt nach `main`, wenn die CI grün ist, jemand anderes unabhängig geprüft hat und alle Abnahmekriterien belegt sind. Änderungen an Rechten, Datenformaten und Veröffentlichung legt es dem Nutzer vor. Der Nutzer schaltet das beim Einrichten je Projekt ein. Es gilt für die künftige Factory, nicht für laufende Teams; bis dahin bleibt die Regel in `AGENTS.md` unverändert.
- **F2 · Schließen durch das Team** · Nutzer, 28.12.2026 („ja“): Tickets schließt das Team, sobald ihre Arbeit nach F1 gemergt und jedes Kriterium belegt ist. Pull Requests ohne Merge schließt es nur, wenn sie nachweislich überholt sind (doppelt oder schon in `main` enthalten), mit Grund; der Branch bleibt erhalten. Alles andere legt es dem Nutzer gesammelt vor. Die Factory-Ansicht nennt, was seit seinem letzten Besuch geschlossen wurde. Gilt wie F1 nur für die künftige Factory.
- **F3 · Gemischtes Team** · Nutzer, 28.12.2026: „die factory soll genau das system unterstützen das wir jetzt gerade einsetzen, mischung aus cloud sessions, lokalen sessions und providern.“ Je Rolle steht in der Teamdatei, wo und mit welchem Anbieter sie läuft. Daraus folgt:
  - Gemeinsam ist allen nur der Kanal über Git. Auftrag, Stand, Pause und Fortschritt laufen darüber, nie über einen Weg, den nur ein Anbieter kennt.
  - Lokale Sessions startet Minimap. Für jede andere hält der Workflow den geprüften Startprompt bereit und wartet, bis die Rolle sich im Kanal angemeldet hat. Cloud-Sessions startet Minimap nicht: Nach ADR 0066 sind sie dort ein Verweis, den der Nutzer von Hand anlegt. Die Factory könnte diesen Verweis beim Anmelden vorschlagen.
  - Die Pause steht als Zustand im Kanal. Jede Rolle beachtet sie vor dem nächsten Auftrag; bei lokalen Sessions kann Minimap sie zusätzlich durchsetzen.
- **F4 · Autopilot ruht** · Nutzer, 28.12.2026 („ok“): Solange in einem Projekt eine Factory arbeitet, ruht dort der Autopilot. Die Einrichtung schaltet ihn aus und sagt es; läuft er gerade an etwas, wartet sie dessen Ende ab. Beim Beenden der Factory kann der Nutzer ihn wieder einschalten.
- **F5 · Umfang von „Ändern“** · Nutzer, 28.12.2026 („ok“): Zuerst Bauende hinzufügen oder ruhen lassen, Grenzen anpassen und die Version aktualisieren, mit Anzeige der Änderung. Andere Rollen austauschen, umbenennen oder ihre Aufgabe umschreiben kommt später.
- **Hinweis zur Oberfläche** · Session `remote-control`, 28.12.2026: Die obere Zeile des Backlogs wird umgebaut (remote-control/336, 341, 342); bei 320 Pixel ist dort kaum Platz. Der Entwurf nutzt die gemeinsame Stelle für Werkzeuge der Seite aus 336 und geht vor der Abnahme dort zum Gegenlesen.

## Abgleich mit der Roadmap

Die Roadmap führt „Sessions in der Cloud“ unter „Nicht“, weil in Version 1 alles auf dem eigenen Rechner läuft. F3 verlangt nicht, dass Minimap sie betreibt, nur dass ein Team sie mitnutzt. Ob die Roadmap das klarstellen soll, entscheidet der Nutzer.

## Schnitt

| Schritt | Ticket | Nutzen für sich | Wo |
| --- | --- | --- | --- |
| 1 | [05](../issues/05-probelauf-mit-echten-sessions.md) Probelauf mit echten Sessions | Belegt die riskanteste Annahme, bevor eine Oberfläche entsteht | ohne Code |
| 2 | [12](../issues/12-pause-und-fortschritt-im-kanal.md) Pause und Fortschritt im Kanal | Hilft schon dem heutigen Team, auch ohne Minimap | Skills |
| 3 | [13](../issues/13-teamdatei-mit-ort-und-rechten.md) Teamdatei mit Ort und Anbieter | Gemischte Teams stehen als Daten fest | Skills |
| 4 | [14](../issues/14-clickdummy-factory.md) Clickdummy Factory | Du siehst den Ablauf, bevor ihn jemand baut | Prototyp |
| 5 | [15](../issues/15-workflow-factory-einrichten.md) Workflow „Factory einrichten“ | Ein Team entsteht nachvollziehbar, am Rechner gestartet | App |
| 6 | [16](../issues/16-factory-ansicht-lesen.md) Factory-Ansicht, nur lesend | Fortschritt unterwegs sehen | App |
| 7 | [17](../issues/17-knopf-einrichten-und-erster-auftrag.md) Knopf, Einrichtung, erster Auftrag | Der gewünschte Ablauf von Anfang bis Ende | App |
| 8 | [18](../issues/18-pausieren-und-aendern.md) Pausieren und Ändern | Eingreifen, ohne an den Rechner zu gehen | App |
| 9 | [19](../issues/19-mergen-und-schliessen-durch-das-team.md) Mergen und Schließen durch das Team | Das Backlog leert sich ohne einzelne Klicks; abschaltbar, mit eigener Abnahme | Skills |

Einordnung des Product Managers (28.12.2026): 2 vor dem Release, 3 und 4 danach, 1 und 5 bis 9 nach dem Session-Kern. 5 bis 8 ändern die App. Ein Team mit den Rechten aus F1 und F2 geht erst in Betrieb, wenn 1 gelungen ist.
