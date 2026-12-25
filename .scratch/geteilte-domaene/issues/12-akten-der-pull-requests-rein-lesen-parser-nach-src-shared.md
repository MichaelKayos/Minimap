# 12: Akten der Pull Requests rein lesen: Parser nach `src/shared`

**What to build:** Schema und Parser der Akten ziehen aus `src/main/pull-requests/records.ts` nach `src/shared`, damit das Projekt-Kit sie ohne die App liest.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

[Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Folgeticket F1.

## Abnahmekriterien

- [ ] Kein Modul unter `src/main` enthält mehr das Schema der Akte; `src/main/pull-requests/` importiert den Parser aus `src/shared`.
  - Prüfung: standard · die Qualitätsprüfung der Änderung ohne neuen Befund · manual
- [ ] Ein Unit-Test unter `tests/unit/shared/` liest Akten der Fassungen 2 und 3 aus `fixtures/` ohne Port und ohne Temp-Ordner; die Tests unter `tests/unit/main/pull-requests/` laufen.
  - Prüfung: standard · Lauf beider Testordner · manual
- [ ] Ein Test liest dieselben Akten mit `scripts/lib/pr-record.mjs` und mit dem Parser der App und nennt jede Abweichung.
  - Prüfung: review · Test; Abweichungen als Kommentar im Ticket · manual
- [ ] Der Parser liest den Block `azure_devops` und nennt die Plattform (`platform`) statt `github`. Fassung 4 gilt nur mit diesem Block und ohne `github`, die Fassungen 2 und 3 nur ohne ihn; alles andere ist ungültig, nie „ohne Plattform“.
  - Prüfung: critical · Unit-Test je Fall, auch mit ungültigem Repository, Nummer und Commit · manual

## Comments

- Ort: Schema und Parser in `src/shared/pull-request-record.ts`; `newRecord` und `writeRecord` bleiben in `src/main/pull-requests/records.ts`. Das Leseergebnis trägt zusätzlich `blockers` (Art, Grund, Datum) und `claim`, für Ticket 17. Die App nutzt beides noch nicht.
- Abweichungen zwischen dem Parser der App und `scripts/lib/pr-record.mjs`, festgehalten in `tests/unit/scripts/pr-record-app.test.ts` mit den Akten aus `fixtures/pull-requests/`:
  - Fassung 1: Das Skript hebt sie auf 3, die App lehnt sie ab.
  - Fassung 2: Das Skript hebt sie auf 3 und führt einen auf GitHub nicht zugewiesenen `owner` als ausstehende Übernahme (`pending_assignees`); die App liest sie als 2 und lässt ihn weg.
  - Unbekannte Fassung, unbekannte Stufe, YAML mit Verweisen (`&`, `*`) und jeder andere Verstoß gegen das Schema, etwa ohne `title` oder mit Text als Nummer: Das Skript liest sie, die App lehnt ab.
  - Unbekannter Status des Anspruchs, unbekannte Blockerart, Datum des Anspruchs als Zahl: Das Skript gibt den Rohwert weiter, die App `null`, `other` und `null`.
  - Fehler im YAML: Das Skript wirft, die App nimmt, was sich lesen ließ.
  - Spiegel `## Kommentare auf GitHub`: Das Skript lässt ihn weg, die App behält ihn in den Abschnitten.
  - Eigene Überschrift wie `## Kommentare der Leser`: Für die App beginnen damit die Abschnitte, für das Skript gehört sie zur Beschreibung.
  - Zeile mit der Kennung unter dem Titel: Das Skript erkennt sie nur mit `pr-` am Anfang, die App mit jeder Kennung.
- Offen: ob das Skript auf den Parser der App umzieht (Erhebung, F1). Der Plan entscheidet es nicht; beide Parser verhalten sich hier wie vorher.
- 2026-12-25 (Einordnung von #336): Pull Request #336 bringt Fassung 4 in `src/main/pull-requests/records.ts`, das der Umbau hierher gezogen hat (`src/shared/pull-request-record.ts`). Der Parser zieht beim Zusammenführen nach; das erste Kriterium verbietet ein zweites Schema unter `src/main`. Zweites Kriterium um Fassung 4 erweitert, letztes neu. `scripts/lib/pr-record.mjs` liest Fassung 4 mit Absicht nicht (`newerVersion`), damit kein Skript sie zurückstuft: Das ist eine weitere benannte Abweichung im Vergleichstest.
- 2026-12-25 (Entscheidung der Leitung, EIN336-5): Mit `pr-369/main-336` verglichen. Der Parser dort liest Fassung 4 wie verlangt, und das letzte Kriterium bleibt im Wortlaut; je Fall belegt es `tests/unit/main/pull-requests/azure-records.test.ts` mit erzeugten Akten. Nicht gebaut ist nur die Form zweier Prüfungen: ein Test unter `tests/unit/shared/`, der Fassung 4 aus `fixtures/` liest, und die ungültigen Fälle mit Akten von dort. Die Akte `fixtures/pull-requests/fassung-4-azure.md` liest bisher nur der Vergleich der beiden Parser. Das zweite Kriterium hat darum wieder seinen Wortlaut von vor #336; die erweiterte Fassung und die Prüfung mit `fixtures/` stehen im vollen Wortlaut in [18](18-projekt-kit-liest-pull-requests-aus-azure-devops.md).
