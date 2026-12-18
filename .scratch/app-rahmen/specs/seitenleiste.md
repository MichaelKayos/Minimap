# Ribbon und Seitenleiste

Eine schmale Symbolleiste ganz links, das **Ribbon**, wird die Hauptnavigation der App. Sie schaltet die Bereiche um, wie heute die Reiter der Seitenleiste. Die Seitenleiste daneben zeigt den Inhalt des gewählten Bereichs. Das Ribbon zeigt normalerweise nur Symbole und lässt sich auf Symbol und Beschriftung ausklappen. Vorbild ist das Ribbon von Obsidian, hier aber als Hauptnavigation.

- Recherche: [`research/seitenleiste-links/dossier.md`](../research/seitenleiste-links/dossier.md) (ITER-01, 2026-12-14, Empfehlung research-more, Konfidenz medium).
- Clickdummy: [`prototype/seitenleiste/`](../prototype/seitenleiste/README.md), Variante D, abgenommen am 2026-12-14.
- Tickets: 64 bis 76, siehe [Tickets](#tickets).

## Entscheidungen

1. **Ribbon als Hauptnavigation** (2026-12-14, Produktverantwortlicher): Die Ribbonbar links der App ist die Hauptnavigation; über sie werden die Bereiche umgeschaltet. Normal Symbolleiste, ausklappbar auf Symbol plus Beschriftung. Gewählt aus den Varianten heute, A „Zwei Zonen“, B „Orte oben, Inhalt folgt dem Ort“ und D „Ribbon“ des Clickdummys; die anderen bleiben nur für den Vergleich im Testmodus (EXP-03).
2. **Bereiche im Ribbon** (2026-12-14, abgenommen mit dem Clickdummy): Workspace, Sessions, Feature Backlog, Inbox, Workflows, Dateien, Worktrees, Studio; unten Einstellungen und Ein-/Ausklappen.
3. **Zählen** (2026-12-14, abgenommen mit dem Clickdummy): „braucht dich“ in Amber zählt nur, was du beantwortest: Sessions und Inbox. Die Summe in der Titelzeile ist die Summe dieser Zähler. Workflows zeigen „n läuft“. Im Symbolmodus steht neben dem Symbol nur die Zahl; das Wort steht in der Titelzeile.
4. **Klick auf den aktiven Bereich** (2026-12-14, abgenommen mit dem Clickdummy): klappt die Seitenleiste ein oder aus, wie die Activity Bar von VS Code.
5. **Ribbon-Maße** (2026-12-14, Produktverantwortlicher): Das Ribbon ist 44 px breit, das Symbol steht mittig, der Zähler liegt auf der oberen rechten Ecke des Symbols und verbreitert die Leiste nicht.
6. **Bündige Überschriften** (2026-12-14, Produktverantwortlicher): Überschrift und Inhalt jedes Bereichs der Seitenleiste beginnen auf derselben Linie, 16 px vom Rand.
7. **Filter als Menü** (2026-12-14, Produktverantwortlicher): Im Bereich Sessions wird „Filtern“ ein Symbolknopf in der Kopfzeile, der ein Menü öffnet; ein gesetzter Filter steht als Wort unter der Kopfzeile.
8. **Gruppiert oder ohne Gruppierung** (2026-12-14, Produktverantwortlicher): Die Sessions lassen sich gruppiert (Feature › Ticket › Session) oder als flache Liste zeigen, gemerkt. Abgenommen mit dem Clickdummy (2026-12-14): als Gruppe „Anzeige“ im Filtermenü, wie heute „Gruppieren“ in `SessionFilters.vue`; die flache Liste sortiert braucht dich, läuft, frei, dann nach Zeit, beendete gefaltet am Ende.
9. **Filter nach Anbieter, Art und Konto** (2026-12-14, Produktverantwortlicher): Das Filtermenü enthält auch die Filter der App aus `SessionFilters.vue`: Anbieter (Claude Code, Codex), Art (Terminal, Chat) und Konto (nur bei Chat-Sessions), je Einzelwahl mit „Alle“. Abgenommen mit dem Clickdummy (2026-12-14): Reihenfolge Status, Anbieter, Art, Konto, Anzeige; Anzahl je Eintrag; ein langes Menü rollt.
10. **Filter wirken überall gleich** (2026-12-14, Produktverantwortlicher): Die Seite „Sessions“ filtert mit der Seitenleiste mit, auch die Zähler und „Beendet (n)“; dort steht „Filter aktiv: …“ mit Löschknopf. Gruppen mit weniger als zwei Werten fehlen im Menü. Die Anzahl je Eintrag beachtet die Filter der anderen Gruppen. Passt nichts, steht „Keine Session passt zu den Filtern.“ (neuer Katalogtext) mit „Filter löschen“; „Keine Sessions mit diesem Status.“ bleibt für einen reinen Statusfilter. Titelzeile und Ribbon zählen weiter ungefiltert.
11. **Geschlossener Rahmen** (2026-12-14, Produktverantwortlicher): Unter der Titelzeile läuft eine Linie über die ganze Breite; die rechten Linien von Ribbon und Seitenleiste beginnen an ihr, in jedem Zustand.
12. **Überschrift führt zur Übersicht** (2026-12-14, Produktverantwortlicher): Die Überschrift eines Bereichs mit eigener Übersichtsseite (Sessions, Feature Backlog, Inbox, Workflows, Studio) ist klickbar und öffnet die Übersicht, markiert mit `aria-current` solange sie offen ist. Ist eine Session (oder ein Feature, Lauf, Prototyp) geöffnet, steht vor dem Namen ein Pfeil zurück („← Sessions“), wie `.back-link` der App. (2026-12-14, abgenommen mit dem Clickdummy)
13. **Zahl am Symbol, Wort in der Titelzeile** (2026-12-14, abgenommen mit dem Clickdummy): Die Zahl auf dem Symbol zusammen mit dem Wort in der Titelzeile („3 brauchen dich“) und im Namen des Knopfs gilt als „Status immer auch als Wort“ (DESIGN.md, Regel „The Word Beside the Colour“). Die Recherche hatte eine reine Symbolspalte deshalb ausgeschlossen (F-069, F-095); das Wort steht jetzt in der Titelzeile, im ausgeklappten Ribbon unter dem Namen und für Vorleser im Namen des Knopfs.
14. **Gemerkter Bereich ohne Umbenennen** (2026-12-14, beim Schneiden der Tickets): Der Bereich je Ordner bleibt im Schlüssel `sidebarTabs`, die alten Werte `explorer` (Dateien), `sessions`, `worktrees` und `studio` behalten ihre Bedeutung; neue Werte kommen dazu. So geht kein gemerkter Reiter verloren, und keine Liste mit Ordnerpfaden bleibt liegen (F-091, F-098). Die Befehle `go-explorer`, `go-sessions` und `go-features` behalten ID und Kürzel (F-107).
15. **Einstellungen als Seite** (2026-12-14, Produktverantwortlicher): Der Knopf „Einstellungen“ unten im Ribbon öffnet im Hauptbereich eine neue Seite „Einstellungen“, Teil dieses Plans. Sie zeigt die Einstellungen, die der Nutzer heute an verschiedenen Stellen ändert; innerer Zustand wie Breiten, `sidebarTabs` oder eingeklappte Zeilen erscheint nicht. 65 legt Knopf und leere Seite an, 75 und 76 füllen sie (Entscheidungen 19 bis 27).
16. **Keine neuen Kürzel** (2026-12-14, Produktverantwortlicher): Workspace, Inbox, Workflows, Worktrees und Studio bekommen kein Kürzel; sie sind über „Gehe zu“ und die Suche erreichbar. Mod+Shift+E, S, F, A und G bleiben, wie sie sind.
17. **Rückweg nur in der Seitenleiste** (2026-12-14, Produktverantwortlicher): Die Seiten von Feature und Lauf verlieren ihren eigenen Link zurück („← Feature Backlog“, „← Workflows“); der Weg zurück ist allein der Pfeil in der Kopfzeile der Seitenleiste (Entscheidung 12). Ist die Seitenleiste eingeklappt, bleiben Zurück in der Titelzeile (Alt+←) und das Ribbon (66).
18. **Ein Statusfilter** (2026-12-14, Produktverantwortlicher): Die Zähler über dem Raster und der Status im Filtermenü sind ein Filter. Ein Klick auf einen Zähler setzt den gemeinsamen Statusfilter auf genau diesen Status, wie in 74 beschrieben.
19. **Anbieter auf der Seite** (2026-12-14, Produktverantwortlicher): Die Felder des Dialogs „Anbieter“ ziehen als Gruppe „Anbieter“ auf die Seite Einstellungen, gespeichert wie im Dialog mit Prüfung `stale` und Rückfrage `confirm-disable`. Der Dialog `SessionPreferences.vue` entfällt; jede Stelle, die ihn heute öffnet (`OverviewTop.vue`, `ProviderQuickStart.vue`, `SessionTargetChoice.vue`, Schnellstart-Aktion `settings` in `EnvironmentDialogs.vue`), öffnet die Seite bei der Gruppe Anbieter (76).
20. **Kein Zahnrad in der Titelzeile** (2026-12-14, Produktverantwortlicher): Das Zahnrad in `TitleBar.vue` entfällt (76).
21. **Doppelte Stellen bleiben** (2026-12-14, Produktverantwortlicher): Der Dialog „Lesedarstellung“ (Aa), die Aufbewahrung in „Lokale Historie“ und die Menüpunkte Sprache und Automatisch speichern bleiben neben der Seite. Beide Wege schreiben dieselben Werte und folgen einander (75).
22. **Darstellungsumschalter bleiben Zustand** (2026-12-14, Produktverantwortlicher): `sessionsLayout`, `workflowLayout`, `workflowLibraryLayout` und `workflowOpenOnly` bleiben Zustand ihrer Seite und stehen nicht auf der Seite Einstellungen.
23. **Freigaben externer Bilder** (2026-12-14, Produktverantwortlicher): Die Gruppe Dokumente zeigt die erlaubten und blockierten Hosts des geöffneten Ordners (`markdownImageAccess`) als Liste mit „Entfernen“ (75).
24. **Dieser Ordner** (2026-12-14, Produktverantwortlicher): Eine Gruppe „Dieser Ordner“ verweist auf Inbox-Einstellungen, die Einstellungen des Autopiloten und „Workflow konfigurieren“; deren Felder bleiben, wo sie sind (75).
25. **Geltung** (2026-12-14, Produktverantwortlicher): Die Seite gilt für alle Ordner, außer der Gruppe Dieser Ordner und der Liste der Bilder, die für den geöffneten Ordner gelten. Die Gruppe Anbieter trennt oben „Für alle Ordner“ und „Für diesen Ordner“ wie der Dialog; der Dialog hat dafür zwei Auswahlfelder nebeneinander (`ProviderDefaults.vue`), keinen Umschalter, und die Seite übernimmt sie so (76).
26. **Gliederung in der Seitenleiste** (2026-12-14, Produktverantwortlicher): Solange die Seite Einstellungen steht, zeigt die Seitenleiste unter der Überschrift „Einstellungen“ (Regeln aus 6 und 12, 16 px-Linie) die Gruppen Allgemein, Dokumente, Anbieter und Dieser Ordner als Sprungziele; die sichtbare Gruppe ist markiert (`aria-current`, Beobachtung beim Rollen). Das ersetzt für diese Seite den Satz aus 65, dass der gewählte Bereich seine Seitenleiste behält (75).
27. **Einstellungen unter „Gehe zu“** (2026-12-14, Vorgabe des Leiters, vom Produktverantwortlichen nicht eigens entschieden): Die Seite bekommt einen Befehl unter „Gehe zu“ ohne Kürzel und einen Eintrag in der Suche, passend zu Entscheidung 16 (75).
28. **Regeln der Seite Einstellungen** (2026-12-14, Produktverantwortlicher, bestätigt die Vorgaben des Leiters): Ein Klick im Ribbon verlässt die Seite, ohne die Seitenleiste einzuklappen (75). Ein ungespeicherter Entwurf der Anbieter fällt beim Verlassen der Seite ohne Rückfrage weg, und das Zahnrad im Dialog „Neue Session“ schließt diesen Dialog, bevor es die Seite öffnet (76).
29. **Statusfilter ohne Selbstaufhebung** (2026-12-14, Produktverantwortlicher): Hat keine Session mehr den gefilterten Status, bleibt der gemeinsame Statusfilter stehen; Raster und Baum zeigen den leeren Treffer mit „Filter löschen“ (74). Eine Selbstaufhebung würde die Wahl im Filtermenü still ändern.
30. **Rasterbreite mit Ribbon** (2026-12-14, Produktverantwortlicher): Zwei Spalten im Raster erst ab 1244 px Fensterbreite; Kachelgröße (sessions/33) und Breite der Seitenleiste bleiben (65).
31. **Zwei Reihenfolgen** (2026-12-14, Produktverantwortlicher): Ohne Gruppierung ordnet nach Entscheidung 8 (braucht dich, läuft, frei); der gruppierte Baum und die Rasterkacheln behalten ihre Reihenfolge (braucht dich, frei, läuft) (73).
32. **Ribbon anpassen** (2026-12-16, Wunsch eines Nutzers): Bereiche lassen sich im Ribbon ziehen und ausblenden, für alle Ordner gemerkt. Ohne eigene Wahl gilt die Reihenfolge aus Entscheidung 2. Einstellungen und Ein-/Ausklappen stehen fest; „Gehe zu“, Suche, Kürzel und die Summe in der Titelzeile bleiben davon unberührt (77).

## Tickets

| Ticket | Inhalt | Blocked by |
|---|---|---|
| [64](../issues/64-bereiche-als-modell-ohne-sichtbare-aenderung.md) | Bereiche als Modell, ohne sichtbare Änderung | – |
| [65](../issues/65-ribbon-als-hauptnavigation.md) | Ribbon als Hauptnavigation | 64 |
| [66](../issues/66-kopfzeile-je-bereich.md) | Kopfzeile je Bereich mit Weg zur Übersicht | 65 |
| [67](../issues/67-geschlossener-rahmen-unter-der-titelzeile.md) | Geschlossener Rahmen unter der Titelzeile | 65 |
| [68](../issues/68-schmales-fenster-ribbon-und-schublade.md) | Schmales Fenster: Ribbon bleibt, Seitenleiste als Schublade | 65 |
| [69](../issues/69-zaehler-im-ribbon-und-summe-in-der-titelzeile.md) | Zähler im Ribbon und Summe in der Titelzeile | 65 |
| [70](../issues/70-seitenleiste-workspace-und-feature-backlog.md) | Seitenleiste für Workspace und Feature Backlog | 66 |
| [71](../issues/71-seitenleiste-inbox-und-workflows.md) | Seitenleiste für Inbox und Workflows | 66 |
| [72](../issues/72-sessions-filtermenue.md) | Sessions: Filtermenü als Symbolknopf | 66 |
| [73](../issues/73-sessions-gruppiert-oder-ohne-gruppierung.md) | Sessions: gruppiert oder ohne Gruppierung | 72 |
| [74](../issues/74-sessions-seite-filtert-mit.md) | Sessions-Seite filtert mit | 72 |
| [75](../issues/75-seite-einstellungen.md) | Seite Einstellungen: Allgemein, Dokumente, Dieser Ordner, Gliederung, Gehe zu | 65, 66 |
| [76](../issues/76-anbieter-auf-der-seite-einstellungen.md) | Anbieter auf der Seite Einstellungen; Dialog und Zahnrad entfallen | 75 |
| [77](../issues/77-ribbon-anpassen.md) | Ribbon anpassen: Bereiche ziehen und ausblenden | 65, 75 |

Reihenfolge: 64 baut nur um. Dann 65, das Ribbon ersetzt den Umschalter; ab hier zeigen Workspace, Feature Backlog, Inbox und Workflows bis 70 und 71 nur ihre Seite im Hauptbereich und eine leere Seitenleiste, und „Einstellungen“ öffnet bis 75 eine leere Seite. Danach laufen 66, 67, 68 und 69 parallel, nach 66 dann 70, 71, 72 und 75 parallel, nach 72 zuletzt 73 und 74, nach 75 dann 76. Der Umbau geht als Ganzes nach `main`, nicht Ticket für Ticket, weil die Zwischenstände nach 65 unvollständig sind. Wer ein Verhalten eines späteren Tickets braucht, wartet auf dieses Ticket; die Kriterien stehen jeweils dort.

## Offen

- Nutzerbelege fehlen (F-121); Experimente EXP-01 bis EXP-08 der Recherche. Kein Ticket deckt sie ab.
- Plus „Neuer Worktree“ in der Kopfzeile von Worktrees: Die App kennt einen neuen Worktree nur im Dialog „Neue Session“. Bis das entschieden ist, hat Worktrees keine Aktion in der Kopfzeile (66).
- Studio hat keine Übersicht ohne gewählten Prototyp (Clickdummy, „Offen“). Die Überschrift führt zur Seite Studio; den Pfeil zurück bekommt Studio erst mit einer solchen Übersicht (66).
- „Gruppieren“ des Rasters nach Anbieter, Art oder Status und der Status „Unbekannt“ fehlen im Filtermenü. 74 lässt „Gruppieren“ auf der Seite Sessions stehen; ob es bleibt, ist offen.
- Das Wort „Bereich“ meint im Glossar die Ordner unter `.scratch/`. 64 klärt den Namen der Einträge im Ribbon im Glossar.
