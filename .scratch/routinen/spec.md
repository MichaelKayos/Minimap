---
title: "Routinen"
description: "Wiederkehrende Pflichten eines Projekts mit Zuständigen, Rhythmus und Schritten als Markdown-Dateien in .minimap/routines/."
epic: "agentic-development"
---

# Routinen

Jedes Projekt hat Pflichten, die immer wiederkommen: Abhängigkeiten aktualisieren, Lizenzen prüfen, das Release-Protokoll durchgehen, Backups testen, Zugänge aufräumen. Heute stehen sie in Köpfen, Kalendern oder einer Wiki-Seite, und keiner sieht im Projekt, wer dran ist und wann es zuletzt geschah. Eine Routine macht daraus eine Datei im Projekt: wer zuständig ist, wie oft, welche Schritte, wann zuletzt erledigt. Minimap zeigt, was fällig ist, erinnert leise den Zuständigen und schreibt „erledigt“ in dieselbe Datei, die mit dem nächsten Commit zum Team reist.

**Stand am 20. Dezember 2026.** Gegrillt, Entscheidungen D1–D11 vom Nutzer. Nichts gebaut. Zuerst kommt der Clickdummy ([01](issues/01-clickdummy-der-routinen.md)), dann Modell und Hauptprozess. Festgehalten in [ADR 0043](../../docs/adr/0043-routinen-als-markdown-dateien-in-minimap.md).

## Problem

- Wiederkehrende Pflichten haben keinen Ort im Projekt. Wer zuständig ist, wann sie fällig sind und wann sie zuletzt erledigt wurden, steht nirgends, wo das Team und seine Agenten es lesen.
- Workflows mit Zeitplan (`src/shared/workflows/triggers.ts`) laufen von selbst. Viele Pflichten brauchen aber einen Menschen, der sie verantwortet und abhakt, auch wenn ein Agent dabei hilft.
- Der Autopilot setzt Tickets um, die einmal entstehen. Eine Pflicht, die jeden Monat wiederkommt, ist kein Ticket.

## Nutzer

- **Wer im Projekt mitarbeitet:** sieht seine fälligen Routinen, arbeitet die Schritte ab und hakt sie ab.
- **Wer das Projekt führt:** sieht alle Routinen nach Zuständigen, legt neue an und verteilt sie neu.
- **Agenten:** können zuständig sein (D8). Sie lesen die Datei wie jede andere im Projekt und melden „erledigt“, sobald die Agenten-API das kann (D9).

## Entscheidungen des Nutzers (Grilling 2026-12-20)

- **D1 Zuständige als Adresse:** Zuständig ist eine Adresse `human:<id>` aus den [Kontakten](#bezug-zu-anderen-bereichen). Solange Kontakte nicht gebaut sind, zeigt Minimap eine Adresse ohne Kontakt als nackte ID (`luis-mendez`). Routinen warten nicht auf Kontakte.
- **D2 Pflicht mit Verantwortung:** Eine Routine ist eine wiederkehrende Pflicht mit einem Zuständigen: Titel, Zuständiger, Rhythmus, Schritte als Markdown, letzte Erledigung. Sie läuft nicht von selbst und ist kein Workflow. Optional nennt sie einen Workflow oder eine Session-Vorlage, die der Zuständige mit einem Klick startet.
- **D3 Datei im Projekt:** eine Datei `.minimap/routines/<id>.md` je Routine, mit dem Repository committet. Frontmatter: `schema_version: 1`, `title`, `assignee`, `every`, `starts`, `last_done`, `last_done_by`, optional `workflow` oder `template`, `paused`. Der Text sind die Schritte als Checkliste. Gelesen mit Valibot je Feld; eine kaputte Datei erscheint mit ihrem Grund. Geschrieben wird mit `expect` gegen den gelesenen Stand; der Ordner wird beobachtet.
- **D4 Fälligkeit:** Nächste Fälligkeit ist `last_done + every`, oder `starts`, wenn die Routine nie erledigt wurde. Der Zustand steht als Wort: *fällig*, *überfällig* (mit Tagen), *erledigt* (in diesem Zeitraum), *pausiert* (`paused: true`); *ungültig* mit Grund. Für eine Routine, die noch nicht begonnen hat, ist *geplant* vorgeschlagen (V3).
- **D5 Erledigt:** „Erledigt“ schreibt `last_done` und `last_done_by`, nachdem Minimap den Diff gezeigt hat. Die Änderung reist mit dem nächsten Commit. Es gibt keinen Verlauf über die letzte Erledigung hinaus; den Rest hält Git.
- **D6 Erinnerung:** Nur die eigenen fälligen Routinen stehen leise in der Inbox, ein Eintrag je Routine, ohne Benachrichtigung und ohne Ton. Fremde stehen nur in der Liste der Routinen. Wer „ich“ ist, kommt aus der Zuordnung je Rechner der Kontakte; bis dahin zählt jede Routine als eigene.
- **D7 Eigener Ribbon-Bereich:** „Routinen“ steht im Ribbon nach dem Feature Backlog, als Kern-Erweiterung mit der gemerkten ID `routines`. Er hat eine Liste nach Zuständigen gruppiert, eine Seite je Routine und einen Editor. Zuerst kommt ein Clickdummy. Claude Code nannte seine geplanten Aufgaben in der Cloud früher ebenfalls „Routinen“; die kleine Überschneidung ist hingenommen.
- **D8 Agenten als Zuständige:** `assignee` darf auch `agent:<id>` sein. Ticket [agents-actors-and-personas/60](../agents-actors-and-personas/issues/60-wiederkehrende-aufgaben.md) gibt diesen Teil an [06](issues/06-routine-starten.md) ab.
- **D9 Agentenroutinen laufen nicht von selbst:** Eine Person startet sie mit einem Klick, mit dem Profil des Agenten und dem genannten Workflow oder der Vorlage. Der Agent darf sie über die Agenten-API als erledigt melden (`last_done_by: agent:<id>`). Was von selbst laufen soll, bleibt bei den Zeitplan-Auslösern der Workflows.
- **D10 Rhythmus:** `every` ist eine Zahl mit Einheit `d`, `w`, `m` oder `y` (`3d`, `2w`, `1m`, `1y`). Alles andere ist ungültig, und die Routine steht als *ungültig* mit Grund da.
- **D11 Neu zuweisen:** Jeder weist auf der Seite der Routine neu zu, nach dem Diff. Es gibt keine Anfrage und keine Zustimmung.

## Entscheidungen zu den Lücken (vom Nutzer bestätigt 2026-12-20)

D1–D11 ließen ein paar Fälle offen. Der Nutzer hat V1–V9 am 2026-12-20 so bestätigt; die Tickets bauen danach. Ticket 06 bleibt `needs-info`, bis die Agenten-API (`agenten-zugriff/14`, `/15`, PR #280) auf `main` ist.

- **V1 Kalendertage:** `starts` und `last_done` sind Kalenderdaten `YYYY-MM-DD` ohne Uhrzeit. Fälligkeit zählt in Kalendertagen des Rechners (Ortszeit).
- **V2 Grenze fällig/überfällig:** *fällig* am Tag der Fälligkeit, *überfällig* ab dem Tag danach, mit den Tagen seit der Fälligkeit (`überfällig seit 3 Tagen`). Vor der Fälligkeit und mit `last_done` steht *erledigt*.
- **V3 Noch nicht begonnen:** Nie erledigt und `starts` in der Zukunft: Zustand *geplant* mit Datum. Keines der fünf Wörter aus D4 passt; das sechste Wort hat der Nutzer bestätigt.
- **V4 Monate und Jahre:** `1m` ab dem 31. Januar ist der letzte Tag des Februars; `1y` ab dem 29. Februar ist der 28. Februar. Die Zahl ist eine ganze Zahl von 1 bis 999; `0d` ist ungültig.
- **V5 Zukunft und Lücken:** `last_done` nach heute ist ungültig (Grund: liegt in der Zukunft). Fehlen `last_done` und `starts`, ist die Routine ungültig.
- **V6 Workflow oder Vorlage:** höchstens eins von beiden. Beide zugleich: ungültig.
- **V7 Wer ist „ich“ ohne Kontakte:** „Erledigt“ schreibt `last_done_by: human:owner`, wie die Inbox heute ihre Nachrichten (Kontakte V5 liest `human:owner` als Alias des lokalen Nutzers). In einem geteilten Repository ist das mehrdeutig; mit Kontakten schreibt Minimap `human:<eigene-id>`. Ohne Zuordnung zählen alle Routinen als eigene, auch die mit `agent:`; mit Zuordnung die mit `human:<eigene-id>` und die des Agenten, der im eigenen Kontakt steht (Kontakte E6).
- **V8 Leise in der Inbox:** Eigene fällige Routinen stehen in einer eigenen Gruppe „Routinen“ der Inbox, unter „Braucht dich“, und erhöhen den Zähler des Ribbons nicht.
- **V9 Schreiben erhält:** Die ID ist der Dateiname (Kleinbuchstaben, Ziffern, Bindestrich wie `profileIdSchema`). Beim Schreiben bleiben der Text, unbekannte Schlüssel und die Reihenfolge der bekannten Schlüssel erhalten.

## Format

```markdown
---
schema_version: 1
title: "Abhängigkeiten aktualisieren"
assignee: "human:luis-mendez"
every: "1m"
starts: "2026-11-02"
last_done: "2026-12-02"
last_done_by: "human:luis-mendez"
template: "abhaengigkeiten-pruefen"
paused: false
---

- [ ] `npm outdated` lesen und Major-Sprünge notieren
- [ ] Minor- und Patch-Versionen aktualisieren, `npm run check`
- [ ] Major-Sprünge als Tickets anlegen
```

- `schema_version`: die Fassung des Formats, jetzt `1`. Eine Datei mit neuerer Fassung ist *ungültig* und bleibt unverändert.
- `title`: Pflicht, höchstens 200 Zeichen.
- `assignee`: Pflicht, eine Adresse nach `participantSchema` (`human:<id>` oder `agent:<id>`, `src/shared/agent-profiles/model.ts`).
- `every`: Pflicht, nach D10.
- `starts`, `last_done`: Kalenderdaten nach V1; mindestens eins von beiden.
- `last_done_by`: eine Adresse; nur zusammen mit `last_done` sinnvoll.
- `workflow` (ID eines Workflows) oder `template` (ID einer Session-Vorlage), höchstens eins (V6).
- `paused`: `true` oder `false`, Vorgabe `false`.
- Der Text: die Schritte als Markdown-Checkliste, höchstens 64 KiB. Die Haken darin sind Notizen für die Arbeit; „Erledigt“ setzt sie nicht zurück und liest sie nicht.

## Zustände als Wort

| Zustand | Wann | Zeigt |
| --- | --- | --- |
| *fällig* | heute ist der Tag der Fälligkeit | „fällig“ |
| *überfällig* | die Fälligkeit liegt vor heute | „überfällig seit N Tagen“ |
| *erledigt* | erledigt, nächste Fälligkeit nach heute | „erledigt · wieder am <Datum>“ |
| *geplant* (V3) | nie erledigt, `starts` nach heute | „ab <Datum>“ |
| *pausiert* | `paused: true`, vor allen anderen | „pausiert“ |
| *ungültig* | Datei nicht lesbar oder ein Pflichtfeld ungültig | „ungültig · <Grund>“ |

Jeder Zustand steht als Wort, nie nur als Farbe. Gründe für *ungültig* sind eine geschlossene Menge (etwa `unreadable`, `newer-version`, `invalid-title`, `invalid-assignee`, `invalid-every`, `invalid-date`, `missing-start`, `done-in-future`, `workflow-and-template`), mit Texten aus dem Katalog.

## Bezug zu anderen Bereichen

- **Kontakte** (abgenommen, nicht gebaut; Spec auf dem Branch `docs/kontakte` unter `.scratch/kontakte/spec.md`): liefert Namen zu `human:<id>` und die Zuordnung „das bin ich“ je Rechner (Kontakte V5). Routinen bauen ohne Kontakte und zeigen bis dahin die nackte ID (D1).
- **Agenten-API** (gegrillt, nicht auf `main`; Branch `feature/agenten-zugriff`, `.scratch/agenten-zugriff/specs/agenten-api.md`, ADR 0034): Operationen mit Wirkung kommen dort erst mit eigenem Anwendungsfall und eigener Stufe. „Routine erledigt“ ist ein solcher Fall (D9, Ticket 06).
- **Workflows:** Zeitplan-Auslöser laufen von selbst; eine Routine nennt einen Workflow nur zum Starten mit einem Klick.
- **Inbox** (Kern-Erweiterung `inbox`): zeigt die eigenen fälligen Routinen (D6, V8).
- **agents-actors-and-personas/60:** Always-on und Zeitpläne der Agenten bleiben dort; nur „Routinen mit Agent als Zuständigem“ zieht hierher.

## Nicht in diesem Bereich

- Selbständiges Ausführen zu einem Zeitpunkt (bleibt bei Workflows mit Zeitplan und beim Autopilot).
- Benachrichtigungen, Töne, E-Mails oder Kalender-Einladungen.
- Ein Verlauf der Erledigungen in der Datei oder in den App-Daten (D5).
- Anfragen, Zustimmung oder Rechte beim Neuzuweisen (D11).
- Übertragen zwischen Rechnern; Routinen reisen nur mit Git.
- Commit oder Push durch Minimap.
- Löschen einer Routine in der App (in der ersten Fassung über den Explorer).

## Später

- Feste Wochentage oder Uhrzeiten („jeden ersten Montag“), Ruhezeiten und Feiertage.
- Mehrere Zuständige oder eine Vertretung.
- Ein Verlauf aus der Git-Historie der Datei auf der Seite der Routine.
- Routinen als Vorlage für Tickets (eine fällige Routine legt ein Ticket an).
- Lesen und Schreiben über das MCP der Inbox für fremde Agenten.

## Tickets

- [01](issues/01-clickdummy-der-routinen.md) Clickdummy der Routinen
- [02](issues/02-modell-lesen-faelligkeit.md) Modell, Lesen und Fälligkeit
- [03](issues/03-routinen-im-hauptprozess.md) Routinen im Hauptprozess lesen, beobachten und schreiben
- [04](issues/04-bereich-routinen.md) Bereich „Routinen“ als Kern-Erweiterung
- [05](issues/05-faellige-routinen-in-der-inbox.md) Fällige eigene Routinen in der Inbox
- [06](issues/06-routine-starten.md) Routine starten mit Workflow, Vorlage oder Agent
