---
title: "Worktree Management"
description: "Create and manage dedicated worktrees for your agents and their tickets"
epic: "agentic-development"
sessions: ["177be91b-d9b8-4f95-b31d-4f70b30001c5"]
---

# Worktree Management

Beim Start einer Session an einem Ticket, einem Feature oder frei kann der Nutzer wählen, dass sie in einem eigenen **Worktree** arbeitet. Minimap legt ihn an und bereitet ihn so vor, dass der Agent sofort loslegen kann. Worktrees sind mit Git kompatibel, setzen Git aber nicht voraus: Wir empfehlen Git, verlangen es nicht.

Stand: Grilling vom 2026-12-09/10, Entscheidungen Q1–Q25. Grundlage der Entscheidungen zu Anlegen, Ort und Vorbereitung ist die Webrecherche in [research/best-practices-2026-12-09.md](research/best-practices-2026-12-09.md).

## Ausgangslage (Code, 2026-12-09)

- Eine Worktree-Option gibt es nicht. Der Dialog „Neue Session“ kennt Ordner, Modell, Effort und Berechtigungsmodus (`src/shared/new-session.ts`), die Argumente an `claude` enthalten kein `--worktree` (`src/shared/claude/claude-cli.ts`). „Worktree“ steht nur in Hinweistexten (`src/shared/i18n/*/workflow.ts`, `docs/agents/issue-tracker.md`) und in der Vorlage „Worktree vorbereiten“, einem reinen Prompt.
- Minimap startet nie `git`; den Branch liest sie direkt aus `.git` (`src/shared/git/git-location.ts`, `src/main/git/branch.ts`).
- Sessions werden einem Ordner über das Präfix ihres `cwd` zugeordnet. Sessions in `<Ordner>/.claude/worktrees/x` erscheinen deshalb ohne Kennzeichnung, Sessions in einem Worktree neben dem Ordner gar nicht.
- Das Board liest nur `<Ordner>/.scratch`; Ticket-Änderungen in einem Worktree sieht es bis zum Merge nicht.

## Entscheidungen

### Begriff und Umsetzung

- **Ein Begriff, zwei Umsetzungen** (Q1): „Worktree“ ist eine isolierte Arbeitskopie des Ordners. Zuerst kommt die Umsetzung mit Git; eine Kopie ohne Git (ohne Merge, mit „Änderungen zurückspielen“ über einen Diff) folgt als eigenes Ticket. Oberfläche und Modell behandeln Git von Anfang an als eine Umsetzung unter mehreren.
- **Begriff** (Q13): In der Oberfläche heißt es in beiden Sprachen „Worktree“, auch für die Kopie ohne Git. Glossar-Eintrag **Worktree**: isolierte Arbeitskopie eines Ordners für eine oder mehrere Sessions, mit Besitzer (Ticket, Feature, keiner) und Umsetzung (Git, Kopie).
- **Minimap ruft `git` auf** (Q7), nur für Worktrees: `worktree add/list/remove`, `status`, `rev-list`. Verwendet wird das `git` aus dem PATH, mit einer Mindestversion. Ohne Git oder ohne Repo ist der Schalter ausgegraut und sagt „Kein Git“. Das verschiebt die Grenze „kein Git-Interface“ aus `PRODUCT.md` und bekommt ein ADR.

### Anlegen und Ort

- **Minimap legt den Worktree selbst an** (Q19): `git worktree add --lock` mit Basis und Branch nach Q8/Q14, dann Vorbereitung, dann `claude` mit dem Worktree als Startordner. Nicht `claude --worktree`: Das zweigt ab Werk von `origin/<default>` ab, hat einen festen Branch-Namen und keinen Schritt für die Vorbereitung. Ein Recherche-Ticket prüft die Variante, den Worktree unter `.claude/worktrees/<name>` anzulegen und mit `claude --worktree <name>` zu starten. Dabei käme Claude Codes Isolation dazu. Zu prüfen ist, ob Claude Code ihn übernimmt, ohne Basis oder Branch zu ändern, und wie es sich beim Beenden verhält.
- **Ort** (Q20): ab Werk neben dem Ordner unter `<Ordnername>.worktrees/<name>`. So liegt der Worktree auf demselben Laufwerk, außerhalb des Repos, mit kurzen Pfaden; die `CLAUDE.md` des Hauptordners lädt nicht doppelt, und kein Werkzeug des Repos erfasst ihn mit. Der Ort ist je Ordner im Dialog „Workflow konfigurieren“ änderbar. Sessions ordnet Minimap über `git worktree list` dem Ordner zu, unabhängig vom Ort. Minimap übergibt `core.longpaths` nur beim einzelnen Aufruf (`git -c …`) und ändert keine Git-Konfiguration.

### Vorbereitung

- **Dateien** (Q21): Ignorierte Dateien wie `.env` kopiert Minimap nach `.worktreeinclude`, dem Format, das auch Claude Code, Codex, Conductor und worktrunk lesen.
- **Befehle** (Q21) stehen in `.minimap/worktree.json`, je Betriebssystem (`setup.windows`, `setup.posix`), eingecheckt fürs Team. Fehlen sie, erkennt Minimap die Lockdatei und installiert damit (`npm ci`, `pnpm install`, `yarn`, `bun install`, `uv sync` …); sonst gibt es keinen Setup-Schritt. Abhängigkeiten werden ab Werk neu installiert, nicht per Junction mit dem Hauptordner geteilt.
- **Im Aufbau sichtbar** (Q22): neue Schritte „Worktree wird angelegt“, „Dateien werden kopiert“, „Worktree wird vorbereitet“, die Ausgabe der Befehle aufklappbar. Scheitert ein Schritt, steht er als *gescheitert* da, mit „Trotzdem starten“ oder „Abbrechen“; der Worktree bleibt.
- **Umgebungsvariablen** (Q23) für Vorbereitung und `claude`-Prozess: `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE`, `MINIMAP_PORT_BASE` (eigener Block von 10 Ports je Worktree). An der Claude-Konfiguration ändert das nichts.
- **Was der Agent erfährt** (Q24): Vorlagen bekommen die Platzhalter `{{worktree}}`, `{{branch}}` und `{{base}}`. Bei einem Start im Worktree hängt Minimap einen kurzen festen Absatz an die erste Nachricht: Worktree, Branch, Basis, „committe auf diesem Branch, merge nicht selbst“, dazu der Pfad des Tickets im Worktree. Der Absatz ist in der Vorschau sichtbar und bearbeitbar.

### Besitzer

- **Ein Worktree hat einen Besitzer** (Q2): das Ticket oder Feature, an dem er angelegt wurde, oder keinen (freie Session). Weitere Sessions am selben Ticket oder Feature, etwa Review oder Fortsetzung, laufen standardmäßig im selben Worktree.
- **Festgehalten im Branch-Namen, nicht im Frontmatter** (Q8): `minimap/<feature>/<nn-slug>`, `minimap/<feature>` oder `minimap/session-<kurz>`. Daraus ergibt sich der Besitzer jederzeit aus `git worktree list`. Was sich nicht ableiten lässt, speichert Minimap lokal im Benutzerdatenordner je Ordner.
- **Branch eines Feature-Worktrees** (Q33, 2026-12-10): `minimap/<feature>/feature` statt `minimap/<feature>`. Git erlaubt keinen Branch, der zugleich Ordner anderer Branches ist; `minimap/<feature>` und `minimap/<feature>/<nn-slug>` schließen sich aus.
- **Vorauswahl beim Start** (Q9): der Worktree des Tickets, sonst der des Features, sonst ein neuer. Im Startdialog lässt sich das ändern: anderer vorhandener Worktree, neuer oder keiner.

### Start

- **Schalter an jedem Einstieg** (Q5): Ticket, Feature, freie Session, „Mit Optionen…“, Alt+Klick. Beim Ticket sitzt er in den Ticket-Details neben „▶ Ticket bearbeiten“, nicht auf der Ticket-Karte (Q26, Clickdummy Runde 1). Die Voreinstellung je Ordner steht im Dialog „Workflow konfigurieren“ und ist ab Werk aus. Vorlagen legen den Worktree weiterhin nicht fest. Gibt es schon einen passenden Worktree, ist er vorausgewählt.
- **Ausgangspunkt** (Q14): Der neue Branch zweigt vom aktuellen `HEAD` des Hauptordners ab, also vom Branch, der in der Statusleiste steht. In „Mit Optionen…“ ist ein anderer Branch wählbar.
- **Ungespeicherte Änderungen im Hauptordner** (Q15): Der Startdialog warnt, dass sie im Hauptordner bleiben, und startet trotzdem. Ausnahme: Ist die Datei des Tickets selbst neu oder geändert und noch nicht committet, kopiert Minimap genau diese Datei in den Worktree. Sonst kopiert Minimap nichts.
- **Zweite Session im selben Worktree** (Q12): Läuft dort schon eine, fragt Minimap wie bei laufenden Ticket-Sessions: „Zur Session wechseln“, „Trotzdem hier starten“ oder „Neuen Worktree“.
- **Vorbereitung nur nach Zustimmung** (Q34, 2026-12-10): Befehle aus dem Repo (`.minimap/worktree.json` oder die Installation nach der Lockdatei) laufen erst, wenn der Nutzer sie für diesen Ordner zugelassen hat. Vor der ersten Vorbereitung zeigt der Aufbau die Befehle mit „Ausführen“ und „Ohne Vorbereitung starten“. Die Zustimmung gilt je Ordner und Befehlsliste und liegt lokal, nicht im Repo; ändern sich die Befehle, fragt Minimap neu. Grund: Sonst führt ein fremdes Repo beim ersten Worktree-Start eigenen Code aus, noch vor der Vertrauensabfrage von Claude Code.

### Tickets und Board

- **Das Board liest auch die aktiven Worktrees** (Q3, Q10): Ist ein Ticket in einem Worktree geändert, zeigt das Board diese Fassung mit dem Hinweis „im Worktree <Name>“. Tickets, die der Agent dort neu anlegt, erscheinen ebenso. So landen Code und Ticket-Status gemeinsam im selben Commit. Geändert heißt (2026-12-10, Ticket 12): Der Worktree eines Tickets spricht für sein Ticket; der eines Features nur für Tickets seines Features, deren Fassung vom Hauptordner abweicht und die dort geändert sind: `git status` nennt sie als geändert oder neu, oder sie sind auf seinem Branch seit der Abzweigung von der Basis committet. Bilder im Ticket und „Datei öffnen“ meinen dieselbe Fassung; „Datei öffnen“ zeigt die Kopie aus einem Worktree nur lesend in der Vorschau, mit dem Worktree im Titel, und die Ticket-Details nennen „im Worktree <Name>“ wie die Karte (2026-12-11, Ticket 23). Alte Kopien aus dem Anlegen verdrängen so nie den Hauptordner.
- **Änderungen der App gehen in die Kopie im Worktree** (Q10): Verschieben, Session verknüpfen und Abhaken an einem solchen Ticket schreibt Minimap in den Worktree, nicht in den Hauptordner, damit der Merge keine Konflikte bringt.

### Anzeige und Verwaltung

- **Session-Karte** (Q11, geändert durch Q27): nur der Name des Worktrees, mit Zeichen, in der Zeile der Angaben direkt nach dem Status („läuft · ⑂ name … Modell · Zeit“). Kein Zustand und kein „Aufräumen“ auf der Karte: Die Fußzeile trägt schon Herkunft, Subagents und Ticket und soll nicht voller werden.
- **Zustand als Wort** (Q11) in der Kopfzeile der Session und im Reiter „Worktrees“: „sauber“, „ungespeicherte Änderungen“, „n Commits voraus“, „zusammengeführt“, „fehlt“ (Ordner außerhalb gelöscht).
- **Reiter „Worktrees“** in der Seitenleiste neben „Sessions“ und „Explorer“ (Q11): jeder Worktree mit Besitzer, Branch, Zustand und Sessions; Aktionen: im Explorer öffnen, im Terminal öffnen, zusammenführen, aufräumen.
- **Worktree-Ansicht** (Q28): Ein Klick auf einen Worktree im Reiter öffnet in der Arbeitsfläche eine Ansicht wie „Alle Sessions“, nur mit seinen Sessions. Kopf: Name, darunter Zustand · Besitzer · Branch ← Basis, die Zähler der Status. Aktionen dort: „Zusammenführen …“, „Im Explorer öffnen“, „Im Terminal öffnen“ und, wenn angeboten, „Aufräumen“. „Neue Session“ startet direkt in diesem Worktree. Die Karten dort zeigen den Worktree nicht noch einmal. Bei „fehlt“ sind Start und Öffnen gesperrt.
- **Was im Worktree passiert ist** (Q35, 2026-12-11, Ticket 16): Die Worktree-Ansicht zeigt im Kopf unter Zustand · Besitzer · Branch ← Basis eine zweite Zeile: kurzer Commit, wann der neueste Commit des Branches war, „n Commits zurück“ zur Basis, „gesperrt“ nur bei einer fremden Sperre, der Ordner mit „Pfad kopieren“. Unter dem Raster, vor „n beendet“: „Commits“ seit der Abzweigung (Commit, Betreff, Autor, Zeit), „Geänderte Dateien“ seit der Abzweigung (Art als Wort, Zeilen dazu und weg, `alt → neu`) und „Offene Änderungen“ (Art, Vormerkung), je mit Zahl; lange Listen zeigen zuerst 10 Commits und 20 Dateien und „und n weitere“. Der Hauptordner zeigt nur die offenen Änderungen. Ein Klick auf eine Datei öffnet sie in der Vorschau, wenn sie in der Umgebung liegt, sonst (Worktree neben dem Ordner) mit dem Programm des Systems; gelöschte öffnen nichts. Gelesen wird beim Öffnen und bei jeder Meldung des Beobachters, nie in einem eigenen Abstand. Nur lesend, Befehle in ADR 0016.
- **Hauptordner im Reiter** (Q29): eine schmale erste Zeile „Hauptordner · Branch“ mit der Zahl seiner Sessions. Sie zählt nicht in „n Worktrees“, hat kein „Zusammenführen“, kein „Aufräumen“ und kein Menü ⋯. Ein Klick öffnet dieselbe Ansicht wie bei einem Worktree, mit den Sessions, die im Hauptordner arbeiten.
- **Aufbau des Reiters** (Runde 3, nach [Recherche](research/seitenleiste-ux-2026-12-10.md)): je Worktree Name, Zustand · Besitzer, `Branch ← Basis`, höchstens zwei Sessions (dringendste zuerst) und „+n“, das die Ansicht öffnet. Neueste zuerst, die Reihenfolge springt nicht bei Statuswechseln; zusammengeführte unten unter „Zusammengeführt (n)“. Rechtsklick öffnet das Menü ⋯; die Liste ist eine Tab-Stelle mit Pfeiltasten, Enter und Umschalt+F10.
- **Statuswort in Session-Zeilen** (Q32): Die Zeilen im Reiter folgen dem Session-Baum: Punkt und Titel, das Statuswort als Tooltip und zugänglicher Name. Ausgeschrieben steht es auf der Karte, in der Kopfzeile und in der Worktree-Ansicht.
- **Menü ⋯** (Q30): „Im Explorer öffnen“, „Im Terminal öffnen“, „Pfad kopieren“, „Zusammenführen …“ und „Aufräumen“; bei „fehlt“ statt „Aufräumen“ „Eintrag entfernen …“.

### Zusammenführen und Aufräumen

- **Minimap merged nie selbst** (Q4). Der Agent committet auf seinem Branch; zusammenführen (lokal oder per PR) tut der Nutzer oder eine Session, die er dafür startet.
- **„Zusammenführen …“** (Q16) im Reiter „Worktrees“ öffnet die Vorlagenauswahl mit der neuen eingebauten Vorlage „Worktree zusammenführen“. Diese Session arbeitet im Worktree: Stand des Basis-Branches übernehmen, Konflikte lösen, prüfen, dann lokal mergen oder einen PR öffnen, je nachdem, was die Agenten-Datei des Projekts vorsieht.
- **Aufräumen anbieten** (Q4, Q17): nur wenn der Worktree „zusammengeführt“ und sauber ist und keine Session darin läuft. Das Angebot ist ein Knopf im Reiter „Worktrees“ (und im Menü ⋯ dort), nicht auf der Session-Karte (Q27), keine Benachrichtigung. Aufräumen löscht Worktree und Branch nach einer Rückfrage. Ein Worktree mit ungespeicherter Arbeit wird nie gelöscht. Wird ein Ticket geschlossen, während sein Worktree noch nicht zusammengeführte Commits hat, steht das als Zustand im Reiter. Minimap löscht nichts von selbst und fragt nicht von selbst nach.
- **Ablauf des Aufräumens** (Q25): Die Rückfrage nennt auch die ignorierten Dateien, die verloren gehen (etwa `.env`). Dann `git worktree remove` ohne `--force` und `git branch -d` (löscht nur zusammengeführte Branches). Keine Höchstzahl an Worktrees; der Reiter zeigt die Anzahl.
- **Eintrag entfernen** (Q30): nur bei „fehlt“. Git kennt dafür nur `git worktree prune`, das alle verwaisten, nicht gesperrten Einträge des Repos entfernt. Minimap löst zuerst die eigene Sperre der fehlenden Worktrees (`git worktree unlock`), dann `prune`. Die Rückfrage nennt alle Einträge, die verschwinden, und die Branches, die bleiben; Branches löscht Minimap hier nie. Die Sessions stehen danach wie beim Aufräumen unter „n beendet“ mit „Worktree entfernt“.
- **Keine Sammelaktion** (Q31): kein „Alle aufräumen …“. Jeder Worktree hat seine eigene Rückfrage; der Abschnitt „Zusammengeführt (n)“ zeigt die Kandidaten gesammelt.
- **Sessions eines aufgeräumten Worktrees** (Q18): Die Rückfrage nennt sie („2 Sessions lassen sich danach nicht mehr fortsetzen“). Danach stehen sie im Session-Baum unter „n beendet“, nur lesbar, mit dem Ort „Worktree entfernt“.
- **Worktree entfernen, Branch bleibt** (Q36, 2026-12-11, Ticket 17): Neben „Aufräumen“ gibt es „Worktree entfernen …“ bei „sauber“ und „n Commits voraus“, wenn nichts offen ist und keine Session läuft: `git worktree remove` ohne `--force`, der Branch bleibt und die Rückfrage nennt ihn. Grund: Squash-Merges, Merges nur auf dem Remote, Worktrees ohne Commits und aufgegebene Arbeit werden nie „zusammengeführt“.
- **Squash-Merge** (Q37, 2026-12-11, Ticket 17): Steht jede auf dem Branch geänderte Datei in der Basis genauso, heißt der Zustand „zusammengeführt (Squash)“. „Aufräumen“ löscht den Branch dann mit `git branch -D`, erst nach der Rückfrage, die ihn nennt; ADR 0016 erlaubt `-D` nur für diesen Fall.
- **Freie Sessions beim Aufräumen** (Q38, 2026-12-11, Ticket 18): Die Rückfrage nennt freie Sessions im Worktree unter „Wird beendet“ und beendet sie vor dem Aufräumen. Arbeitet eine oder braucht sie den Nutzer, bleibt Aufräumen gesperrt und sagt es: „Aufräumen · 1 Session läuft“.
- **Ein Maßstab** (Q39, 2026-12-11, Ticket 18): „Aufräumen“ nur, wenn die Basis im Hauptordner ausgecheckt ist. Sonst „zusammengeführt in <basis> · Hauptordner auf <branch>“ und „Worktree entfernen …“.
- **Abbrechen beim Anlegen** (Q40, 2026-12-11, Ticket 19): „Worktree anlegen“, „Dateien kopieren“, „Vorbereiten“ und die Rückfrage zur Vorbereitung haben „Abbrechen“. Abgebrochenes Anlegen: Minimap entfernt den halb angelegten Worktree sofort wieder. Abgebrochene, übersprungene oder gescheiterte Vorbereitung: Der Worktree bleibt mit dem Zustand „nicht vorbereitet“ und der Aktion „Vorbereiten“ (Ticket 20).
- **„offene Änderungen“** (Q41, 2026-12-11, Ticket 24): Das Wort für nicht committete Änderungen, überall statt „ungespeicherte Änderungen“.
- **Halben Worktree verwerfen** (Q42, 2026-12-11, Ticket 17, wiederverwendet von 19): „Entfernen“ im Schritt „Worktree unvollständig“ darf `git worktree remove --force` nutzen, nur für einen Worktree, den Minimap in diesem Start selbst angelegt hat, der als unvollständig erkannt wurde und dessen Branch keine eigenen Commits hat (`rev-list --count <basis>..<branch>` ist 0); alle drei frisch geprüft im Hauptprozess. Danach löscht Minimap den Branch mit `branch -D`, damit „Erneut anlegen“ denselben Namen nimmt.

### Aufräumen im Tracker

- `integrationen/06` („Sessions und ihre Git Worktrees“) ist jetzt Ticket 01 dieses Bereichs, mit einem Verweis in `integrationen` (heute [git](../git/spec.md)) (Q6).
- Begriff im Glossar (**Worktree**, **Hauptordner**), Entscheidung zu `git` in [ADR 0016](../../docs/adr/0016-git-nur-fuer-worktrees.md).

## Später

- Umsetzung ohne Git (eigenes Ticket): Kopie, wo möglich per Copy-on-Write (APFS, btrfs/XFS, Dev Drive), mit Grundstand und Zurückspielen über einen Drei-Wege-Abgleich je Datei. Zu messen: ob `fs.cp` unter Electron auf macOS wirklich klont, und ob eine Kopie ohne Git beim ersten Start die Vertrauensabfrage von Claude Code auslöst.

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Einordnung:** Die Recherche sieht den Bereich als erstes Inkrement nach dem Release (G01, US03) und Conductor und Claude Code Desktop als direkten Vergleich.
- **Vertrauen vor der Vorbereitung** (G02, Invarianten 5.2): Befehle aus `.minimap/worktree.json` und die erkannte Installation über die Lockdatei führen Code des Repos aus, `.worktreeinclude` kopiert Geheimnisse wie `.env`. Vorgeschlagen ist eine ausdrückliche Vertrauensentscheidung je Ordner vor der ersten Ausführung und vor dem ersten Kopieren. Q21 und Q22 sehen das bisher nicht vor.
- **Keine Sandbox:** Ein Worktree isoliert die Arbeit, nicht die Rechte. Agenten laufen weiter mit den Rechten von Anbieter und System; die Doku sollte das so sagen.
- **Ressourcen** (Risiko 11.3): Jeder Worktree installiert neu und belegt Ports; Platz und Zeit je Worktree messen.
- **Integration** (G08): Abweichung zur Basis und Konflikte schon vor „Zusammenführen …“ (10) sichtbar machen; Status von PR und CI lesend. Weiter in [Verified Delivery](../verified-delivery/spec.md).

## Tickets

[issues/](issues/)
