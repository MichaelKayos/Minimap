# Priorisieren im Feature Backlog

Clickdummy zu [Ticket 59](../../issues/59-clickdummy-priorisieren.md), Plan [rechneruebergreifend.md](../../../always-on-agents/specs/rechneruebergreifend.md) (Q87, Q93, Q104, Q105).

```
npm run clickdummy -- workflow-board/priorisieren
npm run clickdummy:build -- workflow-board/priorisieren   # dist/clickdummy.html, öffnet über file:///
```

## Durchklicken

1. Feature Backlog: Epic-Karten ziehen; die anderen Karten machen Platz, die gezogene bleibt als gestrichelte Lücke an der Stelle, an der sie landet. Esc oder Loslassen außerhalb nimmt zurück. Die Liste der Seitenleiste folgt.
2. „Weitere Features“: Zeilen ziehen, ebenso.
3. Eine Epic-Karte öffnen („Software Design“): ihre Features ziehen. „Vertrag und IPC“ ganz unten braucht dich und bleibt, wo es steht; die Zeile „brauchen dich“ im Kopf nennt es.
4. Tastatur: eine Karte fokussieren, Alt+↑/↓; der Fokus bleibt auf ihr.
5. ⋯ oder Rechtsklick: „Nach oben“, „Nach unten“. Schalter „Autopilot“ neben jeder Feature-Zeile und Epic-Karte; am Epic für alle seine Features, „1/8“ daneben, wenn nur einige an sind.
6. Suche: Treffer wie heute, ziehen geht nicht.
7. Board eines Features mit Autopilot: „Autopilot“ hinter den Zählern im Kopf (nicht am Namen, der bricht bei 1030 px schon um).
8. Stift am Board: „Feature bearbeiten“ mit dem Schalter „Autopilot“ vor „Ordner“; er gilt erst mit „Speichern“, auch wenn er die einzige Änderung ist.

## Echt und erfunden

- Echt: das Fenster der App (`App.vue`), Kopf, Suche, Abschnitte, Karten (`EpicCard`, `BacklogSection`), Seitenleiste, Board. Features und Tickets dieses Repos (`repo.json`, erzeugt am 2026-12-19 aus `.scratch/`, ohne eingestellte) und die Epics aus `.minimap/workflow.json`.
- Erfunden: Autopilot an bei `always-on-agents`, `workflow-board`, `the-minimap-cli`; eine Session *braucht dich* im letzten Feature von „Software Design“, eine *läuft* in „Workflow-Board“. Lastdaten: erfundenes Repo, 7 Epics, 47 Features, eines mit zwölf.
- Entwürfe, die beim Bau nach `src/` ziehen: `FeatureRow.vue` und `EpicRow.vue` (Kopien der echten mit Platz für den Schalter bzw. den neuen Menüeinträgen und dem Schalter), `AutopilotSwitch.vue` (neue Grundkomponente), `ZiehbareFeatures.vue` (statt `FeatureRows.vue`), `PrioritaetsListe.vue` (statt `EpicSections.vue` und `EpicMemberList.vue`), `reihenfolge.ts` (Ticket 60), `use-ziehen.ts`, `texte.ts` (in den Katalog), `AutopilotZusaetze.vue` (Wort im Kopf des Boards, gehört beim Bau in `BoardSummary.vue`; Schalter, gehört in `EditFeatureDialog.vue` und zählt dort zu `dirty`).
- Geschrieben wird nichts. Das Protokoll zeigt `workflow.save-config` mit genau der Liste, die sich ändert (`epics`, `epics[<id>].features`, `looseFeatures`), und `workflow.write-spec` für die Markierung.

## Hash-Links

| Link | Zustand |
|---|---|
| `#uebersicht` | Feature Backlog |
| `#epic-ziehen` | „Feature Backlog“ mitten im Ziehen an Position 2 |
| `#epic` | Epic „Software Design“ geöffnet |
| `#feature-ziehen` | im Epic: das letzte Feature mitten im Ziehen an Position 2 |
| `#menue` | Kontextmenü eines Features unter „Weitere Features“ |
| `#weitere` | „Weitere Features“ |
| `#suche` | Suche „board“, ziehen aus |
| `#board` | Board „Always on Agents“ mit Autopilot |
| `#bearbeiten` | „Feature bearbeiten“ mit Schalter „Autopilot“ |
| `&lokal` | ohne `.minimap/workflow.json`: „lokal gespeichert“ |
| `&ohne-epics` | keine Epics: eine flache, ziehbare Liste |
| `&lange-namen` | lange Namen |
| `&last` | Lastdaten |
| `&lang=en`, `&host=darwin` | Sprache, System |

