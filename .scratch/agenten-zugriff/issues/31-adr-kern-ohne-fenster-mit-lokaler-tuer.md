# 31: ADR „Kern ohne Fenster mit lokaler Tür“

**What to build:** Ein neuer ADR hält fest, wie Minimap ohne Fenster über die lokale Tür erreichbar wird (Start mit `minimap serve`, ein Kern je Profil, Client-Tokens an der CLI), und `GLOSSARY.md` bekommt die Wörter dazu.

**Type:** task

**Blocked by:** 24

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 13, 14, 17, 18, 19, 21, 22, 23, 24

**Anforderungen:** A1, A4

Erstes Ticket des Inkrements „Kern ohne Fenster mit lokaler Tür“ (E21). Wartet auf Pull Request #351 in `main`: #351 ändert auch die Nachträge an `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` und `0034-agenten-api-nach-anwendungsfaellen`, den Eintrag Agenten-API in `GLOSSARY.md` und `docs/architecture.md`.

## Abnahmekriterien

- [ ] Unter `docs/adr/` steht ein ADR „Kern ohne Fenster mit lokaler Tür“ mit einer freien Nummer (beim Schreiben aus `main` und den offenen Branches genommen) und einer Zeile in `docs/adr/README.md`. Er nennt die Entscheidungen E13, E14, E17, E18, E19 und E22 bis E24 des Plans mit Begründung und den verworfenen Wegen: Selbststart beim ersten Aufruf mit Leerlauf-Ende, Besitzer ohne Token, Tokens nur über Fenster oder Handy, eine dauerhaft am Token gespeicherte Stufe. Er legt den Namen des Befehls fest, der eine Stufe neu erteilt. Frei ist frühestens `0057`: `0053` steht in `main`, `0054` bis `0056` in diesem Pull Request, `0052` ist vergeben.
  - Prüfung: review · Der ADR deckt sich mit den Zeilen E13 bis E24 des Plans, keine Entscheidung fehlt oder ist neu außer dem Namen des Befehls · manual
- [ ] Der ADR sagt, was er ergänzt und was bleibt: `0030-minimap-ohne-fenster` („keine Verbindung von außen“), `0034-agenten-api-nach-anwendungsfaellen` (die CLI startet die App nie; der Name `minimap auth` wird `minimap token`), agenten-zugriff/15 Kriterium 4 („nie still aus der CLI“); `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` („kein Daemon“) gilt weiter. Die ergänzten ADRs bekommen einen Nachtrag mit Verweis auf den neuen. Die Nachträge kommen hinter die Nachträge aus #351. `minimap auth` steht nicht im ADR `0034`, sondern in `.scratch/agenten-zugriff/specs/agenten-api.md`; dort wird der Name berichtigt.
  - Prüfung: review · Jeder genannte ADR trägt den Nachtrag; der Verweis nennt den Dateinamen, nicht nur die Nummer · manual
- [ ] Der ADR nennt die Grenze von E13 wörtlich: Die Prüfung auf ein interaktives Terminal und auf ein Token je Session läuft im Programm der CLI; gegen einen Prozess im selben Benutzerkonto schützt sie nicht. Dazu gehört die Datei je Session aus `claude --bg` in den App-Daten, mit Token und Tür als Klartext (`src/main/agent-api/session-server-files.ts`).
  - Prüfung: review · Der Absatz steht unter den Folgen des ADR · manual
- [ ] `GLOSSARY.md` hat je einen Eintrag für die Wörter, die der ADR braucht und die dort fehlen (mindestens Operationskatalog, Tor, lokale Tür, Kern ohne Fenster); kein zweites Wort für dieselbe Sache. `Aufrufkatalog` im Glossar ist der Katalog der CLI-Aufrufe und kein zweites Wort für den Operationskatalog; der Eintrag Agenten-API aus #351 bleibt.
  - Prüfung: standard · Jedes Wort des ADR aus dieser Liste steht im Glossar, der Test der Glossar-Verweise läuft durch · manual
- [ ] Der Abschnitt „Zielarchitektur“ in `docs/architecture.md` nennt den ADR als Quelle an den Regeln, die er trägt, und die Zeile „Kern ohne Fenster mit API“ unter „Weg dorthin“ nennt die Tickets 31 bis 37; die Prüfung der Verweise des Abschnitts meldet keine toten Links.
  - Prüfung: standard · Prüfung der Verweise des Abschnitts ohne Befund · manual

## Comments

- 2026-12-24 (Zielarchitektur): Nach dem Abgleich mit Pull Request #351 (Stand `55827835a`) wartet das Ticket auf dessen Merge; die Kriterien nennen, was #351 an denselben Dateien schon ändert.
- 2026-12-25 (Umsetzung): Der ADR trägt die Nummer `0059`, weil `0057` und `0058` auf einem offenen Branch liegen. Eine Stufe erteilt `minimap token grant` neu (für 35). Abweichungen: „startet die App nie“ steht im Nachtrag vom 20. Dezember zu `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`, nicht in `0034`; beide haben einen Nachtrag. `minimap auth` stand auch in `spec.md` (Q3) und ist dort mit berichtigt. E13, E17, E19 und E22 stehen im ADR in der Fassung nach E70, E85, E98 und E185.
- 2026-12-25 (Befunde aus dem Review, AZ31-1 bis AZ31-10): ADR, Nachtrag in `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`, Glossar und Zielarchitektur sind nachgezogen. Drei Fragen lagen beim Nutzer und sind mit E260 bis E262 entschieden; ADR und Tickets 32 bis 35 nennen sie. Dass `minimap stop` ein interaktives Terminal verlangt, steht im Plan und im ADR, aber noch in keinem Kriterium von 33.
- 2026-12-25 (nach dem Abgleich mit #351 nachzuziehen): Der Text entstand vor dem Merge von Pull Request #351; bis dahin sind die Kriterien 2 bis 4 nicht abschließend prüfbar.
  - Kriterium 2: In `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` und `0034-agenten-api-nach-anwendungsfaellen` stehen die Nachträge aus 31 hinter denen aus #351. Den Rahmen `list`, den ADR, Nachtrag und Zielarchitektur nennen, bringt erst #351 (`src/shared/agent-api/door-frames.ts`).
  - Kriterium 3: `src/main/agent-api/session-server-files.ts` gibt es erst mit #351; Pfad und Aussage (Token und Tür als Klartext) dann am Code prüfen.
  - Kriterium 4: In `GLOSSARY.md` bleibt der Eintrag Agenten-API in der Fassung aus #351; die neuen Einträge daneben gegen die aus #351 halten (Steuern, Vorschlag), damit kein zweites Wort für dieselbe Sache entsteht.
  - `docs/architecture.md`: Den Abschnitt „Zielarchitektur“ ändern beide; danach die Verweise des Abschnitts erneut prüfen.
- 2026-12-25 (AZ31-10, nach dem Abgleich mit #351): Die vier Punkte sind am Stand mit #351 (`84c76d0be`) geprüft. Haken setzt das Review.
  - Kriterium 2: Die Nachträge aus 31 stehen in `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`, `0034-agenten-api-nach-anwendungsfaellen` und `0030-minimap-ohne-fenster` als letzte, hinter denen aus #351. Den Rahmen `list` gibt es (`src/shared/agent-api/door-frames.ts`, `door-list.ts`), wie ADR, Nachtrag und Zielarchitektur ihn nennen.
  - Kriterium 3: `src/main/agent-api/session-server-files.ts` gibt es; der Kopf der Datei sagt „mit Token und Tür als Klartext“, der Absatz unter den Folgen des ADR `0059` stimmt damit überein.
  - Kriterium 4: Der Eintrag Agenten-API steht in der Fassung aus #351. „Tür“ meinte bei Aufrufer den MCP-Endpunkt und sonst die lokale Tür, und Steuern und Vorschlag beschrieben nur das Zeigen; beides ist mit ABGLEICH-9 im Glossar berichtigt.
  - `docs/architecture.md`: Die Prüfung der Verweise (`.claude/skills/target-architecture/drift.mjs`) meldet „Links im Abschnitt: ok“. Die Zeile „Kern ohne Fenster mit API“ nennt die Tickets 31 bis 37.
