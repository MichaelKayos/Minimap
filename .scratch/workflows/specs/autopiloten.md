# Autopiloten

Stand 23.12.2026 · Stufe: in Entwicklung · [Clickdummy](../prototype/autopiloten/README.md) · Bereich [Workflows](../spec.md)

## Ziel

Ein Projekt setzt mehrere Autopiloten nebeneinander ein. Jeder startet bei einem Ereignis des Katalogs, arbeitet ohne Rückfrage je Schritt und ist mit wenigen Klicks eingerichtet.

Leitfall: Ein Mensch setzt `ready-for-dev` auf seinen Entwurf. Autopilot „Umsetzen“ beansprucht den Pull Request, baut ihn und nimmt den Entwurfsstatus weg. „Review“ prüft ihn und setzt `done`. Ein Mensch mergt. „Retro“ wertet die Umsetzung aus und öffnet einen Entwurf mit Verbesserungen.

## Ausgangslage

Vorhanden: Auslöser `kind: 'event'` mit Filter (`src/shared/workflows/triggers.ts`), Aktivierung einer veröffentlichten Fassung mit Rechten, Nachholen verpasster Ereignisse, Schutz vor Kreisläufen (`src/main/workflows/triggers/`).

| Lücke | Beleg | Ticket |
| --- | --- | --- |
| Keine Ereignisse von Pull Requests, GitHub wird nur auf Klick gelesen | `docs/ereignisse.md`, Abschnitt `pull-requests`; native-pull-requests/18 | [71](../issues/71-pull-request-ereignisse.md) |
| Der Lauf bekommt nichts vom Ereignis; Pflichteingaben verhindern die Aktivierung | `startOne` und `activate` in `triggers/index.ts` | [72](../issues/72-ereignisdaten-als-eingaben.md) |
| Ein Promptschritt endet nur durch Bestätigung | `confirmedPrompt`, `unsupportedCompletion` | [73](../issues/73-abschluss-durch-fakten.md) |
| Kein unbeaufsichtigter Agentenschritt im Worktree eines Pull Requests | `src/main/app/workflow-actors.ts` | [74](../issues/74-unbeaufsichtigter-agentenschritt.md) |
| Technische Ereignisnamen, Filter als freier Text | `TriggerEvent.vue` | [75](../issues/75-ereignis-auswaehlen.md) |
| Keine Übersicht und keine Vorlagen | – | [76](../issues/76-ansicht-autopiloten.md), [77](../issues/77-drei-vorlagen.md) |
| Agenten erreichen Workflows nicht | `src/shared/agent-api/catalog.ts` | [78](../issues/78-agent-schlaegt-autopilot-vor.md) |
| Eine angehaltene Session lässt sich nicht ohne Klick mit einem Auftrag fortsetzen | `background-options.ts`, `workflow-session-delivery.ts` | [84](../issues/84-lauf-anhalten-und-fortsetzen.md) |
| Mit demselben Konto starten mehrere Rechner denselben Pull Request | `claimOf` in `triggers/admission.ts` | [85](../issues/85-anspruch-je-rechner.md) |
| Jeder Autopilot wartet für sich, schon markierte Pull Requests bleiben liegen | `deferred.ts`, `watch-compare.ts` | [86](../issues/86-stapel-des-rechners.md) |
| Kein Vorrang | – | [87](../issues/87-fastlane-markieren.md), [88](../issues/88-fastlane-haelt-andere-arbeit-an.md), [89](../issues/89-fastlane-und-ticket-autopilot.md) |
| Stapel, Anspruch und Fastlane sind nicht zu sehen | `lines.ts` | [90](../issues/90-ansicht-stapel-und-fastlane.md) |

## Entscheidungen

Vom Nutzer am 23.12.2026 bestätigt:

1. Ein Agent darf einen Autopiloten vollständig einrichten und vorschlagen. Einschalten tut ein Mensch.
2. „Bereit zum Merge“ ist das vorhandene Label `done`, kein neues.
3. Die Retro startet nach dem Merge.
4. Der Merge bleibt beim Menschen. Pull Requests aus Forks lösen nichts aus.

Vom Nutzer am 23.12.2026 mit dem Entwurf angenommen:

5. Ein Autopilot ist eine aktivierte, veröffentlichte Workflow-Fassung mit Auslöser. Es gibt kein zweites Modell daneben.
6. Minimap liest GitHub nur, solange ein eingeschalteter Autopilot auf Pull Requests hört. Das erste Lesen legt den Stand fest und meldet nichts. Verpasstes ergibt der Vergleich mit dem gespeicherten Stand. Das braucht einen ADR, weil Minimap bisher nur auf Klick liest.
7. Der Lauf bekommt Nummer, Branch und Worktree des Pull Requests als Eingaben. Titel und Beschreibung gelten als fremde Daten.
8. Ein Schritt endet, wenn Minimap seine Bedingung selbst geprüft hat, nie auf das Wort des Agenten. Ohne Erfolg bis zur Frist „braucht dich“ der Lauf.
9. Je Pull Request läuft höchstens ein schreibender Autopilot. Ein von anderen beanspruchter Pull Request startet nichts.
10. Findet das Review Fehler, wird der Pull Request wieder Entwurf mit Kommentar und „braucht dich“. Kein automatischer Kreis zwischen Umsetzen und Review.
11. Ein Pull Request der Retro löst keine weitere Retro aus.
12. Eine neue Fassung des Workflows oder mehr Rechte schalten den Autopiloten aus, bis ein Mensch zustimmt.
13. Der bestehende Ticket-Autopilot steht als erste Zeile in derselben Liste und öffnet seine heutigen Einstellungen.
14. Die Vorlage „Retro“ läuft ohne Interview und schreibt ihre Fragen in den neuen Pull Request.
15. „Autopiloten“ ist ein Reiter im Bereich „Workflows“ neben „Definitionen“ und „Vorlagen“.

Vom Nutzer am 24.12.2026 entschieden (Fastlane und mehrere Rechner):

16. Ein Pull Request oder ein Feature lässt sich als Fastlane markieren. Nimmt ein Autopilot es auf, hält Minimap die Arbeit aller anderen Autopiloten dieses Rechners sofort an. Ihre Worktrees bleiben unberührt, dieselben Sessions arbeiten danach weiter. Sessions des Nutzers laufen immer weiter.
17. Abgenommen ist ein Pull Request der Fastlane mit dem Label `done`, nicht erst mit dem Merge. Dann geht die angehaltene Arbeit weiter.
18. Nur der Rechner, der den Pull Request beansprucht, hält seine Arbeit an. Die übrigen arbeiten ihren Stapel weiter ab.
19. Ein Autopilot fragt GitHub regelmäßig nach passenden Pull Requests. Was ein Rechner beansprucht, steht in seinem Stapel; einer oder mehrere seiner Autopiloten arbeiten ihn ab. Leitfall: Auf Rechner A entstehen Entwürfe, B, C und D holen sie ab.
20. Fastlane, Stapel und Anspruch je Rechner kommen in denselben Pull Request wie die Autopiloten.
21. Ein Rechner beansprucht einen Pull Request mit einer versteckten Markierung auf GitHub ([ADR 0052](../../../docs/adr/0052-ein-rechner-beansprucht-einen-pull-request.md)). Der Name des Rechners ist vorgegeben und änderbar.
22. Wartet der Pull Request der Fastlane auf einen Menschen, geht die angehaltene Arbeit weiter. Nimmt ein Autopilot ihn wieder auf, hält sie erneut an.
23. Ein Feature der Fastlane gilt als abgenommen, wenn alle seine Tickets in der Prüfspalte stehen.
24. Die Vorlage „Review“ prüft streng nach `DEFINITION_OF_DONE.md`: Liegt der Branch hinter seiner Basis, geht der Pull Request zurück in den Entwurf.
25. Gesperrt sind `gh pr merge` und das Merge-Werkzeug von GitHub; andere Wege untersagen die Aufträge der Vorlagen. Den sicheren Schutz geben die Regeln des Zielbranches.

## Reihenfolge

71 und 72 zuerst, daneben 75. Dann 73 und 74, darauf 76 und 77. 78 zuletzt. Danach 84 und 85 nebeneinander, dann 86 und 87, darauf 88, 89 und 90.

## Festlegungen für den Bau

Damit die Tickets nebeneinander entstehen können:

- **Ereignisse (71):** `pull-requests.label-added`, `.opened`, `.ready-for-review`, `.checks-finished`, `.review-submitted`, `.merged`. Jede Nutzlast trägt `environment`, `number`, `branch`, `base` und `commit` (Kopf des Pull Requests), dazu `label`, `result: 'passed' | 'failed'` oder `verdict: 'approved' | 'changes'`. Titel, Beschreibung und Kommentare stehen nie darin (Entscheidung 7). Ein Pull Request, der ohne Entwurfsstatus angelegt wird, meldet `opened` und `ready-for-review`.
- **Eingaben (72):** Der Auslöser `kind: 'event'` bekommt `inputs`, eine Zuordnung vom Namen eines Startfelds auf ein Feld der Nutzlast. Die Felder und ihre Typen kommen aus dem Schema des Ereignisses.
- **Abschluss (73):** `completion` eines Agentenschritts bekommt neben der Bestätigung eine Liste prüfbarer Bedingungen mit Frist. Mehrere gelten gemeinsam.
- **Autopilot (74, 76):** Zustand und Freigabe bleiben in der Aktivierung (`src/main/workflows/triggers/storage.ts`). Rechte und `parallel` gehören dazu.
- **Vorschlag (78):** Eigener Anwendungsfall im Katalog der Agenten-API. Er hängt nicht mehr an [54](../issues/54-agenten-api-bereich-workflows.md), weil der Katalog schon besteht und keine der dortigen Operationen gebraucht wird.

- **Was ein Autopilot ist (76, folgt aus Entscheidung 5):** Die Liste zeigt jeden Workflow, dessen neueste veröffentlichte Fassung einen anderen Auslöser als „von Hand“ hat. An, wartend und ausgesetzt kommen aus der Aktivierung; ohne Aktivierung ist er aus. Name ist der Name des Workflows. Einrichten legt aus Vorlage oder gewähltem Workflow einen eigenen Workflow mit dem gewählten Auslöser an, veröffentlicht und aktiviert ihn. Ändern veröffentlicht eine neue Fassung und aktiviert sie mit den gezeigten Rechten. „Einschalten“ und „Speichern“ sind dabei der Klick des Menschen. „Entfernen“ schaltet aus und archiviert.
- **Felder im Dialog:** „Fertig, wenn“ kommt mit 73, „Gleichzeitig“ mit 74. Ein Feld ohne Wirkung zeigt die Ansicht nicht.
- **Labels (76):** Die Auswahl liest `.minimap/pr-labels.json`, dazu die Labels gelesener Pull Requests; andere bleiben als Text möglich.
- **Vorlagen (77):** Die Erweiterung Pull Requests trägt sie bei. Ein Lauf nach `merged` arbeitet auf einem neuen Branch vom geholten Zielbranch. Ein Autopilot startet nie an einem Pull Request, den er selbst öffnet. `done` zählt nur frisch: seit dem Beginn des Schritts und auf dem geprüften Commit.
- **Geheimnisse (74):** Ein Start durch ein Ereignis prüft die Werte wie ein Start von Hand.

Reihenfolge, ein Schreiber zur Zeit: 71, 72, 75, 76, 73, 74, 77, 78. 73 und 74 warten auf PR 335, der dieselben Dateien ändert.

Fastlane, Stapel und Anspruch (84 bis 90):

- **Anhalten (84):** Reihenfolge: Lauf pausieren, Halt speichern, Session beenden. Der Halt nennt Lauf, Session, Grund und Zeitpunkt und übersteht einen Neustart. Nur was der Halt nennt, setzt Minimap fort; von Hand Pausiertes bleibt pausiert. Fristen verschieben sich um die Dauer des Halts.
- **Fortsetzen (84):** dieselbe Session mit ihren gespeicherten Optionen und einem kurzen Auftrag: zuerst den Stand des Worktrees prüfen, dann weiterarbeiten. Gelingt es nicht, „braucht dich“ der Lauf.
- **Was nie anhält:** Sessions des Nutzers, eine vom Nutzer übernommene Session und die Läufe am Pull Request der Fastlane selbst.
- **Zwei auf der Fastlane:** nacheinander, der ältere Eintrag zuerst.
- **Stapel (86):** eine Reihenfolge für alle Autopiloten des Rechners: Fastlane, dann Priorität, dann Alter.
- **Nachweis über Rechner hinweg:** zwei Profile mit eigener Kennung auf einem Rechner. Das ist eine Nachstellung, kein Lauf auf zwei Rechnern, und so steht es im Ergebnis.

## Offen

- Ein Pull Request, der einem anderen Konto zugewiesen ist, startet weiter nichts (Entscheidung 9). `start-pr` weist den Verfasser zu. Mit einem Konto auf allen Rechnern stört das nicht; mit verschiedenen Konten muss der Verfasser ihn vorher freigeben (`release-pr`).
