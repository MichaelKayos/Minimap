# Backlog am Handy: Ansicht „Features“

Gehört zu [Konzept der PR-Ansicht](konzept.md), E1 und K1. Vom Nutzer am 27.12.2026 bestätigt, nach Ausprobieren des Clickdummys. Freigabe zum Bau durch die Projektleitung steht aus.

## Entscheidungen des Nutzers

- **F1 · Zweck (27.12.2026):** Zuerst Überblick: welches Feature wie weit ist, welche Pull Requests dazugehören, was als Nächstes kommt. Anlegen und Planen folgt später.
- **F2 · Ordnung (27.12.2026):** Epic, darunter Features, darunter ihre offenen Pull Requests. Dieselbe Zuordnung wie am Rechner, kein freier Baum. Tickets erscheinen als Zahl.
- **F3 · Auswahl (27.12.2026):** Zuerst nur Features, an denen gerade gearbeitet wird: offener Pull Request, ein Chat oder der Autopilot arbeitet daran, oder es braucht dich. Die übrigen stehen je Epic hinter „weitere anzeigen“, Features ohne Epic unten unter „Ohne Epic“.
- **F4 · Große Pull Requests (27.12.2026):** Betrifft ein Pull Request vier oder mehr Features, steht er einmal unter „Übergreifend“ mit der Zahl seiner Features und macht sie nicht zu aktiven. Bei zwei oder drei steht er unter jedem. Das geöffnete Feature nennt ihn in jedem Fall. Ohne Feature steht er nur in der Ansicht der Pull Requests.
- **F5 · Zeile (27.12.2026):** Name; darunter offene Pull Requests, offene Tickets, letzte Aktivität; eine dritte Zeile nur bei Besonderem (braucht dich, sonst arbeitet ein Chat oder der Autopilot). Ein zugeklapptes Epic nennt, wie viele Features darunter den Nutzer brauchen.
- **F6 · „Braucht dich“ (27.12.2026):** Nur laufende Arbeit: Ein Pull Request des Features braucht dich (K3), oder ein Chat dazu ohne Pull Request wartet auf Antwort oder Freigabe. Wartende Tickets zählen nicht, ihre Zahlen stehen im geöffneten Feature.
- **F7 · Rangfolge (27.12.2026):** Ziehen am Handy ändert dieselbe Rangfolge wie am Rechner: Epics untereinander, Features innerhalb ihres Epics. Sie gilt auch für den Autopiloten; das Handy sagt es nach dem Ablegen und bietet „Rückgängig“. Ein Feature wechselt so nicht das Epic.
- **F8 · Wechsel der Ansicht (27.12.2026):** Ein Pill-Knopf, der erste in der Reihe mit Sortierung und Filtern, keine eigene Reiterzeile.

## Prüfbare Punkte

Es gelten außerdem K1 (gemeinsame Liste), K5 (Geste, Lücke, Rückgängig) und K11 (Sprache).

### P1 · Aufbau der Liste

- [ ] Die Liste zeigt Epics, darunter ihre Features, darunter deren offene Arbeit. Features ohne Epic stehen unter „Ohne Epic“ ganz unten, davor „Übergreifend“.
- [ ] Zuerst stehen je Epic nur aktive Features da (F3). „n weitere anzeigen“ holt die übrigen dazu, „Weniger anzeigen“ blendet sie wieder aus.
- [ ] Ein Epic ohne aktives Feature ist zuerst zugeklappt und nennt die Zahl seiner Features.
- [ ] Arbeit an vier oder mehr Features steht nur unter „Übergreifend“ mit deren Zahl und macht sie nicht zu aktiven.

### P2 · Zeile

- [ ] Ein Feature zeigt Name, „n in Arbeit“, offene Tickets und letzte Aktivität, dazu höchstens eine weitere Zeile (F5, F6).
- [ ] Zugeklapptes nennt, wie viel darunter den Nutzer braucht, auch „Übergreifend“.
- [ ] Arbeit unter einem Feature sieht aus wie in ihrer eigenen Ansicht. Ein Tipp öffnet sie, „Zurück“ führt dorthin, woher man kam.

### P3 · Sortierung und Rangfolge

- [ ] „Letzte Aktivität“ ist die Vorgabe, „Meine Reihenfolge“ die zweite Wahl. „Nach Aufbau“ und den Filter nach Stufe gibt es hier nicht.
- [ ] Ziehen ordnet Epics untereinander und Features in ihrem Epic, nie darüber hinaus. Lücken öffnen sich nur an erlaubten Stellen.
- [ ] Das ändert `epics` und die Listen der Features in der Workflow-Konfiguration, dieselben wie am Rechner. Danach steht da „Rangfolge geändert. Gilt auch am Rechner und für den Autopiloten.“ mit „Rückgängig“.
- [ ] „Übergreifend“, „Ohne Epic“ und Arbeit unter einem Feature lassen sich nicht ziehen.
- [ ] Ändern braucht dasselbe Recht wie am Rechner; ohne es ist die Liste nur zu lesen.

### P4 · „Braucht dich“

- [ ] Der Schalter zeigt nur die Features nach F6, das am längsten Wartende zuerst, ohne Epics. Ihre Zahl im Schalter stimmt mit den markierten Zeilen überein.

### P5 · Geöffnetes Feature

- [ ] Reihenfolge: Chat, der auf eine Antwort wartet, was dich braucht, weitere Arbeit, Chats, Tickets als Zahlen (offen; gebaut, zur Prüfung; warten auf einen Menschen), „Betroffen von“, Beschreibung.
- [ ] „⋯“ am Feature bietet „Chat beginnen“ und „Nach ganz oben“, am Epic nur „Nach ganz oben“.

## Offen

- Welches Feature zu einem Pull Request gehört, steht heute nur in seiner Beschreibung und seinen Tickets. Es braucht eine feste Regel dafür.
- Schreibt das Handy die Rangfolge, entsteht am Rechner eine uncommittete Änderung an `.minimap/workflow.json`.

## Befund

- 80 Bereiche mit `spec.md`, 10 Epics. Ein Feature ist hier ein dauerhafter Bereich des Produkts und wird nie fertig.
- Zuordnung: `epic:` in der `spec.md` des Features. Rangfolge: `epics`, `features` und `looseFeatures` in der Workflow-Konfiguration (`src/shared/workflow/priority.ts`); derzeit hat kein Epic eine Liste.
- Beides sind Dateien im Repository: Umordnen am Handy hieße, am Rechner eine Datei zu ändern (siehe FB-067, das genau das im Hauptordner nicht still tun soll).
- Der Status eines Tickets sagt nicht, ob es gebaut ist (`workflow-board/97`). „Offen“ und „zur Prüfung“ brauchen die dort geplante Regel.
- Gezählt am 27.12.2026 abends: 19 offene Pull Requests auf GitHub (nachmittags 28). Nach den Bereichen, die ihre Beschreibung nennt: 11 nennen einen, 2 zwei, #357 zehn, #369 siebzehn, 4 keinen. Das ergibt 24 Features mit offenem Pull Request, ohne #357 und #369 nur 9. Laufende Chats sind nicht mitgezählt.
- Wartende Tickets am 27.12.2026: `ready-for-human` 110 in 33 Features, `needs-info` 60 in 16, `needs-triage` 439 in 56. Teils tragen sie schon `stage: verify`.
