# 50: Epics anlegen und Features zuordnen

**What to build:** In der Feature-Übersicht lassen sich Epics anlegen, bearbeiten und löschen und Features einem Epic zuordnen oder direkt in einem Epic anlegen.

**Type:** task

**Blocked by:** 49

**Status:** ready-for-agent

Entscheidungen 10, 11, 17, 18 und 21 in [`../spec.md`](../spec.md), „Epics (Ticket 48)“.

## Abnahmekriterien

- [ ] „Neues Epic“ steht in der Übersicht neben „Neues Feature“ und legt einen Eintrag in `epics` an (Titel, optional Beschreibung). Die ID entsteht aus dem Titel nach Entscheidung 17, bei Kollision mit `-2`, `-3` …, und ändert sich danach nie.
- [ ] Im geöffneten Epic ändert „Epic bearbeiten“ Titel und Beschreibung, ohne eine `spec.md` anzufassen.
- [ ] Löschen fragt nach („n Features kommen zurück in die Übersicht, ihre Tickets bleiben unverändert“), entfernt den Eintrag aus `epics` und die Zeile `epic:` aus den `spec.md` seiner Features, sonst nichts. Scheitert eine `spec.md` (inzwischen geändert), nennt das Board das Feature; der Eintrag ist trotzdem entfernt.
- [ ] „Feature bearbeiten“ und „Neues Feature“ haben ein Feld „Epic“ mit „Kein Epic“, den Epics in ihrer Reihenfolge und „Neues Epic …“ (Titel, optional Beschreibung, im Dialog). Im geöffneten Epic ist es bei „Neues Feature“ vorbelegt.
- [ ] Das geöffnete Epic hat neben „Neues Feature“ immer „Features zuordnen …“ (Mehrfachauswahl mit Suche, scrollender Liste, „Ohne Epic“ offen und anderen Epics zugeklappt, Entscheidung 21); das ⋯-Menü der Epic-Karte bietet Öffnen, Neues Feature darin, Features zuordnen, Epic bearbeiten und Epic löschen (Entscheidung 18).
- [ ] Das Kontextmenü der Feature-Karte hat „Epic …“ mit demselben Auswahldialog, im geöffneten Epic zusätzlich „Aus Epic entfernen“. Alles ist per Tastatur bedienbar.
- [ ] Das Board ändert dabei nur die Zeile `epic:` und lässt `title`, `description` und den Rest der Datei unverändert; ein Feature ohne `spec.md` bekommt eine mit Titel und Beschreibung. Schreiben nach `workflow.json` folgt dem Schutz gegen gleichzeitige Änderungen wie heute.
- [ ] Texte auf Deutsch und Englisch; `npm run check` ist grün.

## Comments
