# 49: Epic-Karten in der Feature-Übersicht

**What to build:** Die Feature-Übersicht zeigt Epics als Container-Karten zwischen den Feature-Karten; ein Klick öffnet das Epic mit seinen Features, die Suche findet Features auch in Epics.

**Type:** task

**Blocked by:** 48

**Status:** ready-for-agent

Entscheidungen 5–9, 12, 13, 15 und 18–20 in [`../spec.md`](../spec.md), „Epics (Ticket 48)“.

## Abnahmekriterien

- [ ] Oben stehen die Epic-Karten in der Reihenfolge von `epics`, danach Epics ohne Eintrag (nur über `epic:` bekannt) alphabetisch nach ID mit einem Hinweis in Worten, darunter die Features ohne Epic nach Dringlichkeit wie heute. Ein „Ohne Epic“ gibt es nicht. Ohne Epics sieht die Übersicht aus wie heute.
- [ ] Die Epic-Karte ist als Behälter erkennbar (Entscheidung 7): Symbol, größerer Titel, „Epic · n Features“, ein Fortschrittsbalken über alle Tickets und die Zähler offen, blockiert, geschlossen, darunter nur bei Bedarf eine Zeile „braucht dich: … · läuft: …“ mit höchstens zwei Namen je Gruppe und „+n“, jeweils als Wort lesbar, nie nur als Farbe. Die Höhe der Karte hängt nicht von der Zahl der Features ab; bei sieben Epics passen alle auf den ersten Bildschirm (1280×900). Epic-Karten springen nicht nach oben, wenn etwas dich braucht.
- [ ] Die Übersicht hat die Abschnitte „Epics“ (mit einem einzeiligen Satz zur Erklärung) und „Weitere Features“ (ohne Satz). Beide klappen über ihre Überschrift ein und aus; eingeklappt zeigt die Überschrift Zahl und Chips „braucht dich“/„läuft“. Der Zustand bleibt je Umgebung erhalten (Entscheidung 5).
- [ ] Braucht ein Feature dich, nennt eine ruhige Zeile im Kopf alle solchen Features nach Dringlichkeit, mit dem Epic in Klammern; ohne „braucht dich“ und bei der Suche entfällt sie (Entscheidung 20).
- [ ] Seite, Reiter in der Seitenleiste und Rückweg heißen „Feature Backlog“ (de und en); `GLOSSARY.md` führt den Namen (Entscheidung 19).
- [ ] Ein Klick (und Enter) auf eine Epic-Karte öffnet das Epic: dieselbe Übersicht mit nur seinen Features nach Dringlichkeit, oben der Pfad „Features › <Epic>“ zurück. Ein daraus geöffnetes Feature führt mit „zurück“ ins Epic.
- [ ] Ein Epic ohne Feature zeigt „Noch keine Features“ ohne Zähler; ein Epic, dessen Features alle eingestellt sind, zeigt „Alle Features eingestellt“, solange „Eingestellte zeigen“ aus ist. Mit dem Haken zählen eingestellte Features mit, oben wie im geöffneten Epic.
- [ ] Mit Suchbegriff wird die Übersicht oben flach: passende Epic-Karten (Titel, ID, Beschreibung) und alle passenden Features, auch in Epics; ein Feature passt auch über den Titel seines Epics und trägt dann die Zeile „in <Epic>“. Im geöffneten Epic filtert die Suche nur seine Features.
- [ ] Das geöffnete Epic wird nicht über Neustart oder Umgebungswechsel gemerkt; verschwindet es (gelöscht, von außen aus `workflow.json` entfernt), springt die Ansicht still nach oben.
- [ ] Texte auf Deutsch und Englisch.
- [ ] Ein Test mit einem Repo-Muster wie dem Spiel-Repo (viele kleine Features, sieben Epics, ein Feature ohne `spec.md`, ein unbekanntes Epic, ein leeres Epic) zeigt Reihenfolge, Summen und Suche; `npm run check` ist grün.

## Comments

Clickdummy: [`../prototype/epics/clickdummy.html`](../prototype/epics/clickdummy.html).

Der Eintrag **Feature Backlog** steht seit dem 9. Dezember 2026 in GLOSSARY.md; offen ist für Entscheidung 19 nur noch die Oberfläche (Seite, Reiter, Rückweg, i18n).
