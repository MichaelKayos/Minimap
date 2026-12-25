# 60: `remote.screen` und `remote.input`: Terminal nur für Geräte

**What to build:** Zwei Operationen, die nur ein Gerät rufen darf: den Bildschirm einer Terminal-Session lesen und in sie schreiben, mit erwarteter Fassung und Schreibreservierung.

**Type:** task

**Blocked by:** 49, 40, sessions/71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 92, 100, 117, 148, 149, 167, 168, 201, 204, 205, 229, 230, 220, 221, 224

**Anforderungen:** A8, A11, A24

Heute: `src/main/remote-control/terminal.ts`. Ein Nachtrag zu ADR `0034-agenten-api-nach-anwendungsfaellen` nennt die zwei Einträge. Der Kern erkennt heute nur die Eingabe von Claude Code (`src/shared/rename/prompt-screen.ts`); die Muster je Anbieter und die Anfänge aus Kriterium 3 als Daten bringt sessions/94, an dem dieses Ticket nicht hängt (E205). Belege: Die Prüfung der Anfänge steht heute im Handler (`send` in `terminal.ts`), das Kürzen des Leerraums und die 4 000 Zeichen nur im Schema der Route (`text` in `src/shared/remote/index.ts`); ein automatischer Auftrag sperrt heute mit `beginPrompt` und antwortet dem Gerät `busy` (`exclusively` in `terminal.ts`). Tasten des Nutzers am Fenster merkt das Register in dieser Zeit vor (E204, sessions/71); eine Eingabe vom Gerät nicht, weil sie an die Fassung des Bildschirms gebunden ist. Entschieden am 25. Dezember 2026: der letzte Satz von Kriterium 5 (E220); ein Entwurf in der Eingabe weist ab und lässt nicht warten (Kriterium 4, E221). Aus der dritten Prüfung (P2-3): Der Testfall „Fenster tippt und Gerät sendet eine Taste“ in Kriterium 5 nennt jetzt die Fassung, mit der das Gerät sendet. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Gebaut wird erst, wenn der Nutzer das Gate für dieses Ticket freigibt.

**Entschieden am 25. Dezember 2026:** Fenster und Gerät sind in einer Session derselbe Schreiber, zwei Geräte ebenso: Ein Auftrag in einen laufenden Lauf wird gelenkt, wenn der Anbieter das kann, sonst vorgemerkt; zwischen ihnen gibt es kein `session-busy` (E201). Tabelle je Halter, Rufendem und Operation: ADR `0054`.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

Aus der dritten Prüfung ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md), B1): Der Leseweg eines Terminals hatte kein Kriterium. Die Form als Strom ist ein Vorschlag des Entwurfs; das Ticket darf sie ändern, solange Fassung und Änderungen durch das Tor kommen.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5. Das Ticket bleibt gesperrt (E229), bis die schmale Nachprüfung gegen B1 bis B5 besteht (E230).

**Schmale Nachprüfung (25. Dezember 2026):** bestanden, kein P0, kein P1; ihre Hinweise der Stufe P2 stehen in den Kriterien ([Bericht](../../architecture/research/einordnung/q-nachpruefung-http-remote-control.md); Stand je Hinweis: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.7).

## Abnahmekriterien

- [ ] `defineOperation` bekommt ein Merkmal „nur diese Arten von Aufrufern“. `catalog.list` zeigt beide Operationen nur `owner`, MCP bietet sie nicht als Werkzeug an, und jede andere Art als `device` wird beim Aufruf abgewiesen.
  - Prüfung: critical · Test je Art von Aufrufer; `tools/list` unverändert · manual
- [ ] `remote.input` nimmt Taste, Text oder Auftrag, je mit der Fassung des zuletzt gelesenen Bildschirms; stimmen Bildschirm, Besitzer oder Reservierung nicht mehr, schreibt der Kern nichts und antwortet mit einem geschlossenen Grund. Strg+C gilt dem Lauf: Es geht durch, solange im selben Terminal derselbe Lauf arbeitet.
  - Prüfung: critical · Test mit veralteter Fassung; Test: Strg+C nach weitergelaufenem Bildschirm · manual
- [ ] Ein Auftrag in eine freie Terminal-Session geht mit der Kopplung (E148, E167); Tasten, auch Strg+C, und Text gehen nur mit „Zusatzrechte“ (E168). Die Operation selbst, nicht erst die Route, kürzt Leerraum am Anfang und Ende des Auftrags und weist danach ab: einen leeren Auftrag, einen über 4 000 Zeichen, einen mit Steuerzeichen außer dem Zeilenumbruch und einen, der mit einem Zeichen beginnt, das der Anbieter der Session als Befehl liest. Diese Anfänge stehen als Daten je Anbieter; für Claude Code sind es `!`, `/` und `#`.
  - Prüfung: critical · Test: jede der drei Arten direkt mit und ohne ihr Recht; Test der Eingabeprüfung an der Operation ohne die Route, auch mit Leerzeichen und Zeilenumbruch vor `/`, `!` und `#`; Test je Anbieter mit Daten · manual
- [ ] Einen Auftrag schreibt der Kern nur in eine freie Session, deren leere Eingabe er am Bildschirm erkennt; steht dort ein Entwurf oder erkennt er die Eingabe nicht, antwortet er mit einem geschlossenen Grund und schreibt nichts; der Auftrag wartet nicht (E221). Für eine Session eines Anbieters, dessen Eingabe der Kern nicht erkennt, antwortet `remote.input` mit einem Auftrag immer so (E205); bis sessions/94 ist das jeder Anbieter außer Claude Code. Tasten und Text gehen für jeden Anbieter.
  - Prüfung: standard · Test mit einem Bildschirm ohne erkennbare Eingabe und mit einem Entwurf; Test je Anbieter: mit Muster getippt, ohne Muster Grund und kein Schreiben ins PTY · manual
- [ ] Vor jedem Schreiben nimmt `remote.input` die Schreibreservierung des Registers. Fenster und Geräte sind dabei derselbe Schreiber, der Besitzer (E168, E201): Schreibt der Nutzer am Fenster oder ein zweites Gerät in dasselbe Terminal, weist `remote.input` nie mit `session-busy` ab; was gilt, entscheidet allein die Fassung des Bildschirms aus Kriterium 2. Wird gerade ein Auftrag des Besitzers in dasselbe Terminal getippt, vom Fenster über `sessions.typePrompt` oder von einem anderen Gerät (zwischen Einfügen und Enter), antwortet `remote.input` mit dem geschlossenen Grund für eine veraltete Fassung, schreibt nichts und merkt nichts vor; auch das ist nie `session-busy` (E220).
  - Prüfung: critical · Test je Zeile für `remote.input` der Tabelle „Halter, Rufender, Operation“ in ADR `0054`: Der Nutzer tippt am Fenster, danach sendet das Gerät eine Taste mit der Fassung von davor (geschlossener Grund für die veraltete Fassung, nicht `session-busy`); liest das Gerät den Bildschirm neu und sendet mit der neuen Fassung, wird die Taste geschrieben; zwei Geräte nacheinander, das zweite mit veralteter Fassung (geschlossener Grund, nicht `session-busy`); Gerät sendet Taste und Auftrag, während der Auftrag eines zweiten Geräts getippt wird (geschlossener Grund für die veraltete Fassung, nicht `session-busy`, nichts im PTY, nichts vorgemerkt) · manual
- [ ] Beide gelten nur, wenn die Richtlinie des Anbieters die Session für Ordner und Modell erlaubt; ohne Fenster antworten sie `no-window`, den allgemeinen Grund des Tors (E224).
  - Prüfung: standard · Test je Fall · manual
- [ ] Das Fenster nutzt weiter seinen privaten Vertrag für das Terminal; an einer Terminal-Session ist nichts eingeschränkt.
  - Prüfung: review · Der Diff ändert keinen Eintrag `terminal.*` des Fenstervertrags · manual
- [ ] `remote.screen` ist eine Operation der Art Strom: Sie antwortet mit einer Momentaufnahme (Zeilen, Cursor, Fassung, ob ein Auftrag geschrieben werden kann) und meldet danach jede Änderung mit einer neuen Fassung. Die Fassung ist die, gegen die `remote.input` prüft. Die Adressen der Handyseite für den Bildschirm und die Änderungen eines Terminals lesen nur daraus; kein Weg von Remote Control ruft danach noch `connection.screen()` oder `terminals.observeOutput` direkt. Das schließt den Schreibweg ein: `/prompt` für ein Terminal und `/action` mit Taste oder Text gehen in diesem Ticket auf `remote.input`, weil Lesen und Schreiben heute dieselbe Fassung teilen (`src/main/remote-control/terminal.ts`).
  - Prüfung: critical · Test: Momentaufnahme, Änderung mit neuer Fassung, Eingabe gegen eine veraltete Fassung; Test: ohne Kopplung kein Rahmen; Suche nach den zwei direkten Aufrufen · manual

## Comments
