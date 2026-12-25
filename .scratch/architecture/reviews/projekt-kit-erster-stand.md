# Befunde: Projekt ohne Minimap abfragen (geteilte-domaene/15, 10)

Gegengeprüft am 25. Dezember 2026. Geprüfter Stand: `cc94c9a15`. **Behebung:** behoben und gemergt in `c831562c4`; Nachprüfung in der Review-Sitzung. Pull Requests in `stand` und `blocker` baut geteilte-domaene/17.

## 1. P1 · geteilte-domaene/10

**Stelle:** scripts/project-kit/board.ts (ticketsIn), scripts/project-kit/commands/board.ts (Prüfung von --spalte), scripts/project-kit/commands/ticket.ts (unreadable), scripts/project-kit/run.ts (Zweig 'misuse')

**Befund:** Eine unlesbare Datei wird als falscher Aufruf gemeldet, sobald ein Bereich, eine Spalte oder ein Ticket genannt ist. Der Zweig 'misuse' verwirft board.problems; bei --json steht dort sogar fest `problems: []`. Nachgestellt mit der Vorlage und fixtures/project-kit, `.minimap/workflow.json` = `{`: `board bestellung` meldet »Den Bereich „bestellung“ gibt es nicht.« mit Exit 2. `board --spalte bau` meldet »Die Spalte „bau“ gibt es nicht. Spalten: inbox, clarify, …« mit Exit 2. `ticket bestellung/02` meldet »Das Ticket bestellung/02 gibt es nicht.« mit Exit 2. Keine Ausgabe nennt workflow.json. `stand` im selben Ordner endet richtig mit 1. Dasselbe bei einem Bereich, der als Verweis nach draußen führt: `tickets fremd` endet mit 2 und »gibt es nicht«. Das verfehlt Kriterium 1 (Exit 1 bei unlesbaren Dateien, 2 nur bei falschem Aufruf) und gibt eine falsche Antwort: Der Bereich ist da. Die Tests decken es nicht ab: Die kaputte workflow.json wird nur mit `stand` geprüft, der Verweis nur mit `tickets` ohne Bereich.

**Vorschlag:** Gibt es board.problems, die die Frage betreffen (workflow.json, Basisordner, der genannte Bereich oder sein issues/), dann mit Exit 1 und diesen problems antworten statt mit Misuse. Mindestens muss Misuse die problems mitnehmen, damit Text und --json sie nennen. Tests: `board <bereich>`, `board --spalte`, `ticket` mit kaputter workflow.json und `tickets <bereich>` bei einem Verweis nach draußen, je Exit 1 mit Grund.

**Gegenprüfung:** Nachgestellt mit kaputter workflow.json: board bestellung, board --spalte bau und ticket bestellung/02 enden mit Exit 2 und „gibt es nicht“, --json mit problems: []; workflow.json wird nirgends genannt. tickets fremd (Verweis nach /etc) endet ebenso mit 2, tickets ohne Bereich dagegen mit 1 und Grund. Das verfehlt Kriterium 1 (Exit 1 bei unlesbaren Dateien, 2 bei falschem Aufruf).

## 2. P2 · geteilte-domaene/10

**Stelle:** scripts/project-kit/board.ts:121-128 (BlockerInfo.missing) und :159-163 (cardsOf), Stand cc94c9a15

**Befund:** Ein Blocker, dessen Datei da, aber unlesbar ist (kein UTF-8, über 1 MB, Verweis nach draußen), steht als „fehlt“ und in --json als missing: true; der Kommentar sagt dazu „Es gibt kein Ticket mit dieser Nummer“. Nachgestellt: lager/04 mit „Blocked by: 05, 01“ und 05-latin.md mit Bytes ff fe ergibt „wartet auf lager/05 (fehlt)“, während dieselbe Ausgabe unter „Nicht lesbar“ die Datei 05-latin.md nennt. `ticket lager/05` unterscheidet den Fall schon richtig („Die Datei ließ sich nicht lesen“).

**Vorschlag:** In cardsOf die Dateien aus board.problems über ticketLocation abgleichen, wie es commands/ticket.ts schon tut, und den Fall eigens nennen: Text „nicht lesbar“, in --json etwa unreadable: true statt missing: true. Dazu ein Testfall.

**Gegenprüfung:** Nachgestellt: lager/96 mit „Blocked by: 95“ und 95-bad.md (kein UTF-8) ergibt „wartet auf lager/95 (fehlt)“, während dieselbe Ausgabe 95-bad.md unter „Nicht lesbar“ nennt. cardsOf setzt missing: !blocker ohne Abgleich mit board.problems, gegen den Kommentar an BlockerInfo.missing. Exit 1 und problems stimmen, darum nur P2.

## 3. P2 · geteilte-domaene/10

**Stelle:** scripts/project-kit/run.ts:60-62 (printable) und :75 (--json), Stand cc94c9a15

**Befund:** Der Schutz „Text aus einem fremden Projekt darf das Terminal nicht steuern“ hat zwei Lücken. (1) --json läuft nicht durch printable, und JSON.stringify maskiert C1-Steuerzeichen und DEL nicht: Ein Titel mit U+009B kommt roh heraus (nachgestellt, cat -v zeigt M-BM-^[). (2) printable entfernt nur \p{Cc}; Bidi-Zeichen wie U+202E bleiben im Text stehen (nachgestellt) und können Titel oder Status optisch vertauschen. Anderswo im Repository fallen \p{Cf} oder \p{Bidi_Control} mit heraus (src/main/ipc/routes/native-automation.ts:42, src/main/adapters/claude-native/decisions.ts:143).

**Vorschlag:** In print() nach JSON.stringify U+007F bis U+009F und Bidi-Zeichen als \uXXXX maskieren (die Daten bleiben gleich); in printable zusätzlich \p{Bidi_Control} entfernen. Den Test „gibt keine Steuerzeichen …“ um --json und U+202E erweitern.

**Gegenprüfung:** Nachgestellt: ticket lager/96 --json gibt U+009B roh aus (M-BM-^[), U+202E bleibt in Text und JSON stehen. printable entfernt nur \p{Cc} und läuft im JSON-Zweig nicht. Die eigene Zusage im Kommentar ist damit lückenhaft; die meisten UTF-8-Terminals werten C1 nicht aus, darum P2.

## 4. P2 · geteilte-domaene/10

**Stelle:** scripts/project-kit/commands/status.ts und commands/blockers.ts; Kommentar in .scratch/geteilte-domaene/issues/10-*.md; Kriterien in 17-*.md

**Befund:** Die Erhebung (Teil 6) verlangt in `stand` die offenen Pull Requests je Stufe und in `blocker` je Pull Request seine Blocker. Beides fehlt; der Kommentar in 10 nennt als Grund den Parser aus 12. Ticket 17 nennt in Auftrag und Kriterien aber nur die neuen Befehle prs, pr, workflows, agenten, spur und umgebung, kein Nachziehen von stand und blocker. Der Rest ist also keinem Ticket zugeordnet und geht leicht verloren.

**Vorschlag:** In Ticket 17 ein Kriterium ergänzen: `stand` nennt offene Pull Requests je Stufe, `blocker` die Blocker je Pull Request, beides mit Test gegen fixtures/project-kit.

**Gegenprüfung:** Die Erhebung, Teil 6, verlangt offene Pull Requests je Stufe in stand und Blocker je Pull Request in blocker. Ticket 17 nennt in Auftrag und Kriterien nur die neuen Befehle; der Rest steht allein im Kommentar von 10. Teil 6 ist in 17 verlinkt, ein prüfbares Kriterium fehlt aber.

## 5. P2 · geteilte-domaene/10

**Stelle:** scripts/project-kit/run.ts:9-14 (ALWAYS_NEEDS), Stand cc94c9a15

**Befund:** Der Plan nennt im Abschnitt „Projekt-Kit“, Punkt „Was das Kit nicht kann“: Sessions, Terminals, Harness, Autopilot, alles mit Zustand außerhalb des Ordners; dafür soll das Kit als Wort sagen, dass Minimap nötig ist. Der Harness fehlt in needsMinimap, und `kit.mjs harness` antwortet „Den Befehl „harness“ gibt es nicht“, während `sessions` und `autopilot` „Minimap nötig“ sagen. Das Kriterium des Tickets zählt in Klammern nur die drei gebauten auf.

**Vorschlag:** Eine Zeile { what: 'harness', name: 'Harness', … } in ALWAYS_NEEDS ergänzen und die erwartete Liste im Test nachziehen, oder die Lücke in Ticket 17 mit den Läufen von Workflows aufnehmen.

**Gegenprüfung:** Der Plan (zielarchitektur.md:889) zählt „Sessions, Terminals, Harness, Autopilot“ auf und verlangt dafür das Wort, dass Minimap nötig ist. ALWAYS_NEEDS hat keinen Harness, und kit.mjs harness antwortet „Den Befehl gibt es nicht“ (nachgestellt). Das Ticketkriterium nennt in Klammern nur die drei gebauten, darum P2.

## 6. P2 · geteilte-domaene/10

**Stelle:** docs/adr/0055-projekt-kit-als-datei-im-projekt.md (kein Satz zur Sprache); scripts/project-kit/** (fester deutscher Text), DEFAULT_COLUMNS in board.ts

**Befund:** Die offene Frage des Schreibers stimmt: Weder Plan noch ADR 0055 legen die Sprache der Ausgabe fest. Die Erhebung nennt sie offen (Teil 6) und gab sie ausdrücklich dem ADR zur Entscheidung (F8: „… Lizenzen in der Datei, Sprache der Ausgabe …“); ADR 0055 ist angenommen, ohne sie zu nennen. Die Konventionen sprechen eher gegen nur Deutsch: AGENTS.md sagt „The UI is German and English“, und die CLI `minimap` wählt de oder en nach MINIMAP_LANGUAGE, LC_ALL, LC_MESSAGES, LANG (cliLanguage in src/shared/agent-api/cli-face.ts:296). Das Kit bleibt immer deutsch; ohne lesbare workflow.json gilt das auch für die Spaltennamen in --json. Die Entscheidung steht nur als Kommentar im Ticket.

**Vorschlag:** Dem Nutzer vorlegen, bevor geteilte-domaene/11 die Datei in Projekte schreibt, und das Ergebnis in ADR 0055 eintragen. Bei Deutsch und Englisch: eine kleine eigene Wortliste im Kit, Sprache nach derselben Regel wie cliLanguage, ohne Import aus src/shared/i18n/.

**Gegenprüfung:** Bestätigt: Weder Plan (E68, E94, E107, E141, A13) noch ADR 0055 nennen die Sprache; die Erhebung lässt sie in Teil 6 offen und gibt sie in F8 dem ADR. PRODUCT.md nennt Deutsch und Englisch für das Produkt. Es ist eine offene Entscheidung des Nutzers vor Ticket 11, kein Verstoß gegen eine getroffene, also P2.

## 7. P2 · geteilte-domaene/10

**Stelle:** src/shared/workflow/markdown.ts, legacyBlockers (`/\([^)]*\)/g`), und src/shared/workflow/ticket-body.ts, sectionsOf/criteriaOf (viele Codezäune); im Kit über readTicket

**Befund:** Eine einzige Datei unter der Grenze von 1 MB hängt das Kit auf. Gemessen mit `stand`: `**Blocked by:** ` gefolgt von 990 000-mal `(` läuft nach 20 s noch, ebenso 247 500 Zeilen ```` ``` ````. Bei 25, 50 und 100 KB voller Klammern sind es 0,6 s, 1,2 s und 5,8 s, der Aufwand wächst also mindestens quadratisch. Die Parser sind älter als das Paket und treffen auch das Board der App. Das Kit macht sie aber zum Weg, auf dem man fremde Klone liest, und die Grenze MAX_BYTES schützt davor nicht.

**Vorschlag:** Klammern in legacyBlockers linear entfernen (`\([^()]*\)` oder ein Durchgang über die Zeichen) und das Überspringen der Codezäune linear machen; einen Test mit großer Eingabe und Zeitgrenze ergänzen. Als eigenes Fehlerticket möglich, weil es auch die App betrifft.

**Gegenprüfung:** Nachgestellt: 25, 50 und 100 KB Klammern in „Blocked by:“ brauchen 0,4, 1,2 und 5,0 s; 990 000 Klammern und 247 000 Zeilen Codezaun laufen beide in die Grenze von 20 s. Die Parser sind älter als das Paket und die Eingabe ist konstruiert, die Folge ist nur ein hängender Leseaufruf: P2, eigenes Fehlerticket passt.
