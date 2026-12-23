---
title: "Projektkarte"
description: "Eine ruhige Karte des Ordners von der Idee bis zum Merge: Ideen, Features, Tickets, Sessions aller Anbieter, Worktrees und Pull Requests."
epic: "agentic-development"
---

# Projektkarte

Die Projektkarte zeigt den ganzen Ordner auf einen Blick, wie die Minimap eines Strategiespiels: Ideen links, rechts davon, was daraus wurde, bis zum Merge. Wer etwas wählt, sieht seine Herkunft und seine Folgen. Was dich braucht, fällt auf, ohne zu blinken. Die Karte liest nur; gearbeitet wird in Board, Sessions und Git-Leiste.

Entstanden im Grilling vom 20. Dezember 2026 (Nutzerwunsch: „a visual minimap to let the user explore a graph from idea to production … what is related to an idea, how the different outputs are correlated, session-trees, agents … like a rpg or RTS, ttg, minimap“). Recherche: [Spiele und Graphen](research/projektkarte/spiele-und-graphen.md), [Bestand der Verknüpfungen](research/projektkarte/bestand-verknuepfungen.md). Clickdummy: [prototype/projektkarte/](prototype/projektkarte/README.md).

## Pläne

- Tickets des ersten Schnitts (Entscheidung 24): [02 Ideen lesen](issues/02-ideen-lesen.md), [03 Modell der Karte](issues/03-modell-der-karte.md), [04 Seite Projektkarte](issues/04-seite-projektkarte.md), [05 Liste](issues/05-liste-der-karte.md), [06 Statusleiste](issues/06-eintrag-in-der-statusleiste.md), [07 Ideen im Feature Backlog](issues/07-ideen-im-feature-backlog.md), [08 Pull Requests](issues/08-pull-requests-auf-der-karte.md). Reihenfolge: 02 → 03 und 07 → 04 und 08 → 05 und 06.
- Entscheidung über Speichern und Ableiten: [ADR 0036](../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md).

## Entscheidungen

1. **Hauptfrage:** Die Karte zeigt den Stand des ganzen Projekts (C). Was dich braucht (A) und woher etwas kommt (B) sind eingebaut: Was dich braucht, fällt auf der Übersicht auf; die Herkunft eines Knotens zeigt seine Auswahl.
2. **Einheit:** beides über Zoom. *Übersicht*: Ideen und Features mit Zahlen je Feature. *Nah*: Tickets, Sessions, Worktrees, Pull Requests. Eine Auswahl zeigt Herkunft und Folgen hell und den Rest leiser.
3. **Ort:** ein eigener Ribbon-Bereich mit ganzer Seite, wie das Feature Backlog, dazu ein leiser Eintrag in der Statusleiste, der sie öffnet. Kein Overlay, das immer da ist; ein Feld im Workspace vielleicht später.
4. **Spieloptik:** nur als Struktur. Bahnen je Idee, zwei Zoomstufen, eine Übersicht mit Sichtfenster in einer festen Ecke, immer nach Norden, Unerkundetes gestrichelt und leiser, Questlinien als Herkunft der Auswahl, „braucht dich“ als ruhige Marke ohne Bewegung. Eine Form je Art, der Status als Wort an jedem Knoten. Kein Ton, kein Blinken, keine Kamera, die von selbst springt; Bewegung höchstens beim Zoomen, mit `prefers-reduced-motion` keine.
5. **Nur lesen:** Ein Klick wählt und zeigt Details daneben; Doppelklick oder „Öffnen“ öffnet den Knoten in seiner gewohnten Ansicht (Session, Ticket, Board, Worktree). Keine Aktionen auf der Karte.
6. **Name:** „Projektkarte“ (_English_ „Project map“), Bereich `.scratch/projektkarte/`. „Karte“ allein bleibt die Karte eines Tickets im Board.
7. **Idee als eigene Art:** Es gibt einen neuen Typ *Idee* (Nutzerwahl C statt Epic oder Feature als Idee).
8. **Rechtes Ende:** Pull Request gemergt oder Worktree zusammengeführt, und Ticket geschlossen. Releases und Tags kommen als weitere Spalte, sobald `release-workflow` Tags anlegt.
9. **Neue Verknüpfungen:** zuerst ableiten aus dem, was es gibt (Branchname, Session-Baum, Arbeitsstände, Transkripte); abgeleitete Kanten tragen „abgeleitet“. Gespeichert wird nur, was sonst verloren geht: „Pull Request → Ticket“ nach dem Entfernen des Worktrees, als `prs:` im Frontmatter des Tickets. Eine ADR hält das fest.
10. **Pull Requests und CI:** nur, was Minimap schon lokal weiß (Nummer aus der Session, CI aus den Arbeitsständen), mit „Stand hh:mm“ und leiser, wenn älter als die letzte Abfrage; nie als live ausgegeben. Ein Knopf „Von GitHub aktualisieren“ ist ein späteres Ticket im Bereich `github`. Kein Abruf im Hintergrund.
11. **Idee und Studio:** Die Idee der Karte ist die Idee auf Ebene des Produkts (warum, für wen). Ein Entwurf des Studios hängt als Entwurf darunter; seine Dateien bleiben, wo sie sind. Im Glossar heißt die Idee der Karte **Idee**, das Erzeugnis der Studio-Ideation in Doku **Entwurf**; der Text „Neue Idee“ im Studio bleibt.
12. **Ablage:** `.scratch/ideen/NN-slug.md`, ein Ordner für alle Ideen, nummeriert wie Tickets, im Repository. Der Ordner hat keine `spec.md` und ist darum kein Feature.
13. **Format und Richtung:** eine Markdown-Datei je Idee mit `title`, `description` und Status. Features und Tickets nennen ihre Idee (`ideas: ["ideen/03"]` im Frontmatter der `spec.md`, wie `epic:`); nur dort steht die Verknüpfung. Status als Wort: *offen*, *verfolgt* (ein Feature nennt sie), *umgesetzt* (alle ihre Features geschlossen), *verworfen* (von Hand). Geschrieben werden nur *offen* und *verworfen*; *verfolgt* und *umgesetzt* sind abgeleitet.
14. **Ideen anlegen:** von Hand oder durch Agenten (Format plus Anleitung) und mit „Neue Idee“ im Feature Backlog sowie einem Feld „Mit Idee verknüpfen“ am Feature. Nicht auf der Karte.
15. **Größe und Erledigtes:** Erledigtes faltet sich: je Feature ein Sammelknoten „12 erledigt“, aufklappbar; beendete Sessions ebenso unter ihrem Ticket; älter als 30 Tage verborgen, bis man aufklappt (30 Tage als Einstellung). Unerkundetes (Idee ohne Feature, Feature ohne Ticket) steht leiser.
16. **Live:** Die Karte folgt den Ereignissen des Kerns (Sessions, Tickets, Dateien; ADR 0027), ohne neues Polling. Das Layout bleibt stehen: Neues kommt hinzu, Vorhandenes rückt nicht.
17. **Textform:** eine Seite mit dem Umschalter Karte | Liste. Die Liste ist eine Baumtabelle mit denselben Daten und derselben Auswahl. Auf der Karte ein Tabstopp, Pfeile folgen den Kanten, jeder Knoten wird in Worten angesagt (etwa „Session Layout ausprobieren, braucht dich, Codex, abgezweigt aus Modell aus Board und Sessions“).
18. **Anbieter und Agenten:** Minimap ist nicht an Claude Code gebunden. Jede Session zeigt ihren Anbieter als Wort (Claude Code, Codex, Gemini, Ollama und künftige). Agenten (Profile unter `.minimap/agents/`, Entwurf des Bereichs `agenten-zugriff` auf Branch `claude/dazzling-khorana-679877`) stehen als Marke an der Session, in der sie arbeiten, nicht in eigener Spalte; Agenten ohne Session sind im ersten Schnitt nicht auf der Karte. Was nur ein Anbieter liefert (etwa Kosten aus Claude-Transkripten), ist eine Zugabe und darf fehlen.
19. **Clickdummy:** ja, vor den Tickets ([01](issues/01-clickdummy-projektkarte.md)).
20. **Nah ohne Spalte Idee** (aus dem Clickdummy, Runde 1): In der Stufe *Nah* steht die Idee als Kopf ihrer Bahn über allen Spalten statt in einer eigenen Spalte, damit Feature bis Pull Request neben den Details Platz haben. In der *Übersicht* bleibt die Spalte Idee.
21. **Ecke der Übersicht:** Die Übersicht mit Sichtfenster liegt über der Karte unten links und lässt sich mit einem kleinen Knopf ausblenden; gemerkt je Ordner.
22. **Unerkundet nur ohne Feature:** Gestrichelt und leiser steht nur eine Idee ohne Feature. Eine umgesetzte Idee sieht normal aus; verworfene Ideen falten sich zu „n verworfen“ am Ende der Karte.
23. **Sessions je Ticket:** In der Stufe *Nah* höchstens drei laufende oder offene Sessions je Ticket, der Rest als „+n“; beendete Sessions zusammengefasst als „n beendet“, wie im Session-Baum.
24. **Erster Schnitt:** (1) Ideen lesen, (2) Modell der Karte mit abgeleiteten Kanten aus Board, Sessions aller Anbieter und Worktrees, (3) Seite Projektkarte mit Zoom, Herkunft und Übersicht, (4) Liste, (5) Eintrag in der Statusleiste, (6) „Neue Idee“ und „Mit Idee verknüpfen“ im Feature Backlog, (7) Pull Requests auf der Karte mit `prs:` und ADR. Später: Knopf „Von GitHub aktualisieren“, Spalte Release, Entwürfe des Studios unter einer Idee, Feld im Workspace. Prüftiefe: standard für die meisten Kriterien, review für Modell und Kanten (2, 7), critical für die Seite (3) mit Abnahme durch den Nutzer.
25. **Zoom Weit | Nah** (nach der Critique, F7): Die Zoomstufen heißen *Weit* und *Nah* (en: *Wide*, *Detail*); *Übersicht* heißt nur noch die Ecke mit Sichtfenster. Wo frühere Entscheidungen die Stufe *Übersicht* nennen, gilt *Weit*.
26. **Ticketstatus mit Spaltennamen** (F20): Ein Ticket zeigt seinen Status mit dem Namen seiner Spalte im Board, so geschrieben wie dort („Bauen“); Sessions und Ideen behalten ihre kleingeschriebenen Wörter.

## Anschluss an das Studio

27. Das Feature und sein Ticket öffnen über die Details dieselbe Produktfunktion. Zurück erhält Karte oder Liste und die Auswahl. Die Umsetzung steht in [studio-ecs/14](../studio-ecs/issues/14-projektkarte.md).
28. „Idee entwickeln“ öffnet den geführten Weg vom Objekt bis zum prüfbaren Auftrag. Die Karte bleibt lesend. Der [Clickdummy](prototype/projektkarte/README.md) und die [Review](../studio-ecs/research/review.md) dokumentieren den Versuch.
