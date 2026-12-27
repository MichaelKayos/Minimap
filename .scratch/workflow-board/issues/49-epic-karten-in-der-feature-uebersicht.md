---
stage: verify
---

# 49: Epic-Karten in der Feature-Übersicht

**What to build:** Die Feature-Übersicht zeigt Epics als Container-Karten zwischen den Feature-Karten; ein Klick öffnet das Epic mit seinen Features, die Suche findet Features auch in Epics.

**Type:** task

**Blocked by:** 48

**Status:** ready-for-agent

Entscheidungen 5–9, 12, 13, 15 und 18–20 in [`../spec.md`](../spec.md), „Epics (Ticket 48)“.

## Abnahmekriterien

- [x] Oben stehen die Epic-Karten in der Reihenfolge von `epics`, danach Epics ohne Eintrag (nur über `epic:` bekannt) alphabetisch nach ID mit einem Hinweis in Worten, darunter die Features ohne Epic nach Dringlichkeit wie heute. Ein „Ohne Epic“ gibt es nicht. Ohne Epics sieht die Übersicht aus wie heute.
- [x] Die Epic-Karte ist als Behälter erkennbar (Entscheidung 7): Symbol, größerer Titel, „Epic · n Features“, ein Fortschrittsbalken über alle Tickets und die Zähler offen, blockiert, geschlossen, darunter nur bei Bedarf eine Zeile „braucht dich: … · läuft: …“ mit höchstens zwei Namen je Gruppe und „+n“, jeweils als Wort lesbar, nie nur als Farbe. Die Höhe der Karte hängt nicht von der Zahl der Features ab; bei sieben Epics passen alle auf den ersten Bildschirm (1280×900). Epic-Karten springen nicht nach oben, wenn etwas dich braucht.
- [x] Die Übersicht hat die Abschnitte „Epics“ (mit einem einzeiligen Satz zur Erklärung) und „Weitere Features“ (ohne Satz). Beide klappen über ihre Überschrift ein und aus; eingeklappt zeigt die Überschrift Zahl und Chips „braucht dich“/„läuft“. Der Zustand bleibt je Umgebung erhalten (Entscheidung 5).
- [x] Braucht ein Feature dich, nennt eine ruhige Zeile im Kopf alle solchen Features nach Dringlichkeit, mit dem Epic in Klammern; ohne „braucht dich“ und bei der Suche entfällt sie (Entscheidung 20).
- [x] Seite, Reiter in der Seitenleiste und Rückweg heißen „Feature Backlog“ (de und en); `GLOSSARY.md` führt den Namen (Entscheidung 19).
- [x] Ein Klick (und Enter) auf eine Epic-Karte öffnet das Epic: dieselbe Übersicht mit nur seinen Features nach Dringlichkeit, oben der Pfad „Features › <Epic>“ zurück. Ein daraus geöffnetes Feature führt mit „zurück“ ins Epic.
- [x] Ein Epic ohne Feature zeigt „Noch keine Features“ ohne Zähler; ein Epic, dessen Features alle eingestellt sind, zeigt „Alle Features eingestellt“, solange „Eingestellte zeigen“ aus ist. Mit dem Haken zählen eingestellte Features mit, oben wie im geöffneten Epic.
- [x] Mit Suchbegriff wird die Übersicht oben flach: passende Epic-Karten (Titel, ID, Beschreibung) und alle passenden Features, auch in Epics; ein Feature passt auch über den Titel seines Epics und trägt dann die Zeile „in <Epic>“. Im geöffneten Epic filtert die Suche nur seine Features.
- [x] Das geöffnete Epic wird nicht über Neustart oder Umgebungswechsel gemerkt; verschwindet es (gelöscht, von außen aus `workflow.json` entfernt), springt die Ansicht still nach oben.
- [x] Texte auf Deutsch und Englisch.
- [x] Ein Test mit einem Repo-Muster wie dem Spiel-Repo (viele kleine Features, sieben Epics, ein Feature ohne `spec.md`, ein unbekanntes Epic, ein leeres Epic) zeigt Reihenfolge, Summen und Suche; `npm run check` ist grün.

## Comments

Clickdummy: [`../prototype/epics/clickdummy.html`](../prototype/epics/clickdummy.html).

Der Eintrag **Feature Backlog** steht seit dem 9. Dezember 2026 in GLOSSARY.md; offen ist für Entscheidung 19 nur noch die Oberfläche (Seite, Reiter, Rückweg, i18n).

### Umsetzung, 9. Dezember 2026

`npm run check` grün (418 Testdateien, 4399 Tests, 31 übersprungen). Umgesetzt mit einem Subagent (Sonnet), Vorlage war der Clickdummy.

- Reine Logik in `src/shared/workflow/backlog.ts` (Reihenfolge, Summen, Aufmerksamkeitszeile, Zeile „brauchen dich“, flache Suche); `byAttention` liegt jetzt dort.
- Komponenten: `EpicCard.vue`, `EpicStand.vue`, `EpicChips.vue`, `BacklogSection.vue`, `FeatureRows.vue`; `FeatureList.vue` kennt vier Zustände (ohne Epics wie bisher, Abschnitte, flache Suche, geöffnetes Epic). Eingeklappte Abschnitte je Umgebung im Store `stores/backlog-sections.ts`, gemerkt in den App-Daten (`main/workflow/backlog-sections.ts`, `settings.json`), wie der Reiter der Seitenleiste (user-interface/07).
- Store: `epicId`, `showEpic`, `showParent`; Alt+← in `WorkflowView.vue`; der Verlauf der Titelzeile (`view-history.ts`) kennt das Epic.
- Test nach dem Muster des Spiel-Repos: `tests/unit/game-repo.testutil.ts`, genutzt in `backlog.test.ts` und `FeatureList.epics.ssr.test.ts`.

Abweichungen vom Clickdummy, bewusst:

- „Epic · n Features“ zählt nur sichtbare Features (Entscheidung 13); leere und ganz eingestellte Karten zeigen nur „Epic“.
- Kein ⋯-Menü an Epic-Karten und keine Knöpfe „Neues Feature“, „Features zuordnen“, „Epic bearbeiten“ auf der Epic-Seite: das kommt mit 50. Der Hinweis beim nicht eingetragenen Epic endet ohne „Öffnen, um es einzutragen“ (auch 50).
- Die Meta-Zeile des Boards nennt das Epic nicht.
- Die Suche wird beim Öffnen und Verlassen eines Epics geleert.

Nachgezogen auf Wunsch des Nutzers: „Gehe zu › Feature Backlog“ im Menü und im Vollbild „Feature Backlog“ / „Zurück zum Feature Backlog“ (de, en).

Sichtprüfung im Browser-Modus (`npm run dev:web`, Beispieldaten vorübergehend um zwei Epics, ein nicht eingetragenes und ein loses Feature ergänzt, 1280 px): Übersicht, Epic-Seite, Board mit „← Konto und Zugang“, Alt+← zurück, flache Suche mit „in …“ und eingeklappter Abschnitt entsprechen dem Clickdummy. Nicht gesehen: Aufmerksamkeitszeile und Zeile „brauchen dich“ (die Beispieldaten haben keine Sessions an Features; durch Tests abgedeckt), schmale Breite. E2E und Web-Rauchtest liefen nicht (nur Selektoren angepasst), macOS nicht.

### Review, 9. Dezember 2026

Ein Review (Opus) über 48–50 fand keinen Datenverlust; die Befunde sind behoben (Commit „Befunde aus dem Review behoben“). Alt+← kollidierte mit „Zurück“ im Ansichtsverlauf (app-rahmen/30): Auf Entscheidung des Nutzers bleibt Alt+← „Zurück“, der Handler in `WorkflowView.vue` und der Hinweis „(Alt+←)“ in den Tooltips sind entfernt (Entscheidung 18 angepasst). Eine Ebene hoch geht es über den Rückweg-Knopf.

Beim vollen `npm run check` lief `tests/lint/grenzen.test.ts` unter Last zweimal in sein Zeitlimit (30 s), einzeln und im dritten vollen Lauf grün; nicht verursacht durch diese Änderungen.
