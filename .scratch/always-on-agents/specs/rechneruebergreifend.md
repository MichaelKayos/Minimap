# Autopilot über Rechner hinweg

Stand: Grilling vom 2026-12-19, Entscheidungen Q85–Q116. Setzt die Entscheidungen Q1–Q84 aus [spec.md](../spec.md) fort und ändert einige davon (jeweils genannt).

## Ziel

Auf einem Rechner entstehen Features und Tickets bis zur Übergabe an den Autopilot, gepusht auf den Branch eines Draft-PRs. Ein anderer Rechner, auch einer mit wenig Speicher und ohne Fenster, holt diesen Stand regelmäßig und setzt die freigegebenen Tickets der Features um, die für den Autopilot markiert sind, in der Reihenfolge, die der Nutzer im Feature Backlog per Ziehen festlegt. Ergebnisse kommen als Pull Requests zurück.

## Ablauf

1. Rechner A: Grilling, Clickdummy, Tickets bis „Bereit“; Features mit „Autopilot an“ markieren, Epics und Features ordnen; committen und pushen (Branch des Draft-PRs).
2. Rechner B: `minimap autopilot <Ordner>` im Ordner, der diesen Branch ausgecheckt hat. Der Wächter holt alle *n* Minuten, spult vor und holt das nächste Ticket nach Priorität.
3. Der Orchestrator setzt im Worktree um, pusht `minimap/<feature>/<nn-slug>` und öffnet einen Draft-PR in den Feature-Branch.
4. Rechner A: Review im PR; Merge oder Änderungswunsch. Nach dem Merge werden abhängige Tickets frei.

## Entscheidungen

### Was reist, was lokal bleibt

- **Auswahl und Priorität im Repo** (Q85, ändert Q4 für diese beiden): Welche Features der Autopilot bearbeitet und in welcher Reihenfolge, steht im Repo und reist mit `git push`. Lokal je Rechner bleiben: ein/aus, Gleichzeitigkeit, Modell, Effort, Berechtigungsmodus, Holintervall, Prüfbremse, Aufräumen.
- **Ausdrücklich markieren** (Q86, ändert Q3 und Q51): Jedes Feature hat eine Markierung „Autopilot“, ab Werk aus. Der Wächter holt nur Tickets markierter Features; ohne markiertes Feature holt er nichts. Epics haben keine eigene Markierung; „Alle Features des Epics“ setzt sie für alle seine Features.
- **Ablage** (Q93): Die Markierung steht als `autopilot: true` in der Frontmatter der `spec.md`, neben `epic:`. Die Reihenfolge steht in `workflow.json`: `features: [ids]` je Eintrag in `epics` und die Liste `looseFeatures` für Features ohne Epic. Ein Feature, das in keiner Liste steht, kommt ans Ende seiner Liste, alphabetisch. Ohne `.minimap/workflow.json` gilt die lokale Konfiguration; die Reihenfolge reist dann nicht, und das Feature Backlog zeigt daneben „lokal gespeichert“.
- **Keine Warnung bei ungepushter Markierung** (Q106): Die Git-Leiste zeigt den Vorsprung schon.

### Priorität

- **Reihenfolge von Hand** (Q87, ändert Q9 und workflow-board/48 Entscheidung 6 und 11): Epics und Features in einem Epic ordnet der Nutzer per Ziehen. Diese Reihenfolge gilt im Feature Backlog und beim Abholen. Tickets eines Features: weiter kleinste Nummer zuerst. Features ohne Epic: eigene Liste, nach allen Epics. Die Zeile „brauchen dich“ (workflow-board/48 Entscheidung 20) bleibt.
- **Wo gezogen wird** (Q104): im Feature Backlog an Epic-Karten, an Features im geöffneten Epic und unter „Weitere Features“. Die Liste der Seitenleiste folgt, zieht aber nicht. Tastatur: „Nach oben“ und „Nach unten“ im Kontextmenü, Alt+↑/↓ an der fokussierten Karte. Bei aktiver Suche ist Ziehen aus.
- **Schalter an den Karten** (Q116, Clickdummy workflow-board/59 Runde 3, ändert Q105): Jede Feature-Zeile und jede Epic-Karte im Feature Backlog trägt neben dem ⋯-Knopf einen Schalter „Autopilot“ mit Wort. Am Epic schaltet er alle seine Features; an, wenn alle an sind, bei einigen steht „n/m“ daneben. Das Wort an der Karte und „Autopilot an/aus“ im Kontextmenü entfallen; Wort im Kopf des Boards (hinter den Zählern) und Schalter in „Feature bearbeiten“ bleiben.
- **Markierung zeigen und setzen** (Q105): leises Wort „Autopilot“ an der Feature-Karte und im Kopf seines Boards; „Autopilot an/aus“ im Kontextmenü der Karte und in „Feature bearbeiten“. Die Auswahl im Dialog „Autopilot“ wird diese Markierung (schreibt `spec.md`), mit dem Wort „im Repo gespeichert“.

### Holen und Vorspulen

- **Ausgecheckter Branch** (Q88): Der Wächter arbeitet auf dem Branch, der im Ordner ausgecheckt ist; kein Wechsel. Zwei PR-Branches brauchen zwei Ordner. Ausnahme seit [remote-control/24](../../remote-control/issues/24-autopilot-findet-draft-pr.md): Ein Draft-PR mit dem Label `autopilot` läuft unabhängig davon in einem eigenen Worktree.
- **Holen und Vorspulen** (Q89, Ausnahme zu ADR 0017, 0022, 0025; [ADR 0029](../../../docs/adr/0029-der-autopilot-holt-und-spult-vor.md)): Nur wenn der Autopilot an ist und lokal ein Intervall eingestellt ist (ab Werk aus, eingeschaltet 5 Minuten), holt Minimap (`fetch`) und spult den Hauptordner vor (`merge --ff-only` auf den Upstream). Nie Merge, Rebase oder Stash. Ist der Hauptordner geändert oder auseinandergelaufen, hält das Vorspulen an mit dem Grund als Wort (*auseinandergelaufen*, *ungespeicherte Änderungen*); der Autopilot arbeitet auf dem letzten Stand weiter.
- **Holen vor dem Abholen** (Q94, Q107): Vor jedem Abholen holt der Wächter, auch ohne eingestelltes Intervall. Scheitert das, holt er nichts und zeigt „Autopilot · offline“; beim nächsten Versuch neu. Laufendes bleibt unberührt.
- **Ohne Upstream wie bisher** (Q113, schränkt Q89 und Q107 ein): Hat der ausgecheckte Branch keinen Upstream (kein Remote oder kein verknüpfter Branch), entfallen Holen und Remote-Anspruch; der Wächter holt ab wie bisher. Ein eingetragener, aber unerreichbarer Remote bleibt *offline*.
- **Blocker erst nach dem Merge** (Q97, bestätigt Q50): Ein abhängiges Ticket startet erst, wenn der PR seines Blockers in den Feature-Branch gemergt und vorgespult ist. Kein Stapeln von Branches.

### Anspruch über Rechner hinweg

- **Remote-Branch als Anspruch** (Q94, erweitert Q12): Der erste Schritt des Orchestrators pusht `minimap/<feature>/<nn-slug>`. Ein Ticket, dessen Branch auf dem Remote liegt, gilt als von einem anderen Rechner beansprucht. Ein Rennen von Sekunden bleibt möglich.
- **Wann ein Remote-Branch fremd ist** (Q108): nur wenn dieser Rechner keinen Worktree auf dem Branch hat und der Branch nicht in den ausgecheckten Branch gemergt ist.
- **Auf anderem Rechner** (Q98): Ein so beanspruchtes Ticket steht im Dialog „Autopilot“ und auf der Board-Karte als *auf anderem Rechner*, mit Branch und, wenn es ihn gibt, dem Link zum PR. Nur lesend, aus dem letzten Holen, ohne „Erneut starten“, nie *hängengeblieben*.

- **Aufgegebene Tickets** (Q114): Ein Remote-Branch beansprucht nur, solange sein letzter Commit höchstens 7 Tage alt ist; danach gilt das Ticket auf jedem Rechner als *hängengeblieben*. Aufgeräumt wird durch Löschen des Remote-Branches.

### Ergebnisse, Fragen, Nacharbeit

- **Der Orchestrator pusht, Minimap nicht** (Q90, bestätigt ADR 0016): Die Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“ lassen den Orchestrator seinen Branch pushen und einen Draft-PR in den Feature-Branch öffnen, ein PR je Ticket.
- **Fragen ohne Fenster** (Q99): Ein Rechercheticket prüft auf einem echten Rechner, ob Remote Control von Claude Code `claude --bg`-Sessions erreicht, nach einmaliger Einrichtung durch den Nutzer (`remoteControlAtStartup` in dessen Benutzereinstellungen; Minimap schreibt das nicht, ADR 0028). In jedem Fall bekommen die Vorlagen eine Ersatzregel ohne Fenster: Statt zu warten schreibt der Orchestrator `**Frage:**` unter `## Comments`, pusht, öffnet oder ergänzt den Draft-PR und endet. Der Lauf endet als *Frage offen* (neues Ergebnis im Verlauf).
- **Nacharbeit** (Q100, erweitert Q24): Mit jedem Holen spult der Wächter seine eigenen Autopilot-Worktrees auf ihren Remote-Branch vor, nur wenn sie sauber sind. Steht das Ticket danach wieder in der Auslöserspalte, startet nach Q24 eine neue Session im selben Worktree. Geänderter oder auseinandergelaufener Worktree: *hängengeblieben* mit Grund.
- **Prüfbremse** (Q96, entscheidet G16): Der Wächter holt nichts Neues, solange *n* seiner Tickets in der Prüfspalte stehen und ihr Branch noch nicht in den ausgecheckten Branch gemergt ist: „Autopilot · wartet auf Prüfung (5)“. Ab Werk 5, 0 heißt ohne Grenze, lokal.
- **Gemergte Worktrees entfernen** (Q101): lokale Einstellung, ab Werk aus (`--cleanup-merged`). Nach einem Holen entfernt der Wächter nur eigene Autopilot-Worktrees, deren Branch in den ausgecheckten gemergt ist und die sauber sind, nach den Regeln von ADR 0016 (`worktree remove` ohne `--force`, `branch -d`, Squash-Prüfung).

### Ohne Fenster

- **Dieselbe App ohne Fenster** (Q91; [ADR 0030](../../../docs/adr/0030-minimap-ohne-fenster.md)): `minimap autopilot <Ordner>` startet denselben Hauptprozess von Electron ohne Fenster, unter Linux ohne Display. Wächter, Regeln und Verlauf sind dieselben. Eine Sperre je Ordner verhindert einen zweiten Wächter; hat die App den Ordner mit eingeschaltetem Autopilot offen, lehnt die CLI mit Grund ab.
- **Schmale CLI** (Q92): `minimap autopilot <Ordner> [--concurrency n --model … --fetch 5m]` läuft im Vordergrund und schreibt je Abholen, Start und Ergebnis eine Zeile (`--json`: eine JSON-Zeile je Ereignis). Strg+C holt nichts Neues mehr, laufende Sessions laufen weiter (wie Q20). `minimap autopilot status <Ordner>` liest `autopilot-runs.json` direkt, ohne Verbindung zur App. Alles Weitere bleibt in `the-minimap-cli` ungegrillt.
- **Einstellungen** (Q95): Schalter überschreiben die lokale Datei, die der Dialog auf diesem Rechner schreibt; Vorrang Schalter, Datei, Vorgabe. `--save` schreibt die Schalter in die Datei.
- **Startprüfungen** (Q102): Mindestversion von Git, `claude` gefunden und angemeldet, Ordner vertraut (Ticket 11), Upstream des ausgecheckten Branches erreichbar, Sperre frei. Scheitert eine, endet der Befehl mit Grund als Wort und eigenem Exitcode. `--check` prüft nur.
- **Kein Dienst-Installer** (Q103): Start beim Hochfahren richtet der Nutzer selbst ein; eine Anleitung unter `docs/howto/` zeigt je System ein Beispiel.

### Übergang und Schnitt

- **Umzug der lokalen Auswahl** (Q109): Hat dieser Rechner eine gespeicherte Auswahl (alte Regel), bietet der Dialog einmal „Auswahl ins Repo übernehmen“ an und markiert diese Features; danach fällt die lokale Auswahl weg. Ohne Auswahl zeigt der Dialog „Keine Features für den Autopilot“.
- **Bereiche** (Q110): `always-on-agents` (Markierung, Holen, Anspruch, Bremse, Nacharbeit, Aufräumen, *Frage offen*, Umzug, Remote Control), `workflow-board` (Priorität, Wort „Autopilot“), `the-minimap-cli` (Befehl ohne Fenster). ADR 0029 und 0030. Glossar: *Priorität*, *Prüfbremse*, *Auf anderem Rechner*, *Frage offen*.
- **Clickdummies zuerst für die Oberfläche** (Q111): `workflow-board/priorisieren` (Ziehen, Tastatur, Wort, Kontextmenü) und `always-on-agents/rechneruebergreifend` (Holen, Bremse, „Auf anderem Rechner“, *Frage offen*, Umzug). Die CLI braucht keinen.
- **Reihenfolge** (Q112): ADRs und Recherche Remote Control; parallel Markierung mit Umzug, Priorität mit Abholreihenfolge, Holen mit Vorspulen; dann Anspruch, Bremse, Nacharbeit, Aufräumen; dann ohne Fenster mit Sperre, dann CLI; dann Vorlagen mit *Frage offen*; zuletzt die Anleitung. Die Clickdummies laufen neben den ersten beiden Schritten.

- **Prüftiefe** (Q115): Die vorgeschlagenen Prüfungen der Tickets gelten; `critical` (Bestätigung durch den Nutzer) für die Remote-Control-Probe (19), Aufräumen mit Squash-Merge und Junction (26), Linux ohne Display (the-minimap-cli/01) und den Befehl `minimap` je Paket (the-minimap-cli/02).

## Tickets

- `always-on-agents`: 18 bis 28
- `workflow-board`: 59 bis 62
- `the-minimap-cli`: 01 bis 06
