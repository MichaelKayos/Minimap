# 31: ADR „Kern ohne Fenster mit lokaler Tür“

**What to build:** Ein neuer ADR hält fest, wie Minimap ohne Fenster über die lokale Tür erreichbar wird (Start mit `minimap serve`, ein Kern je Profil, Client-Tokens an der CLI), und `GLOSSARY.md` bekommt die Wörter dazu.

**Type:** task

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidungen 13, 14, 17, 18, 19, 21, 22, 23, 24

**Anforderungen:** A1, A4

Erstes Ticket des Inkrements „Kern ohne Fenster mit lokaler Tür“ (E21). Hängt an keinem anderen Ticket und fasst keine Datei an, die PR #351 ändert, außer `docs/architecture.md`.

## Abnahmekriterien

- [ ] Unter `docs/adr/` steht ein ADR „Kern ohne Fenster mit lokaler Tür“ mit einer freien Nummer (beim Schreiben aus `main` und den offenen Branches genommen) und einer Zeile in `docs/adr/README.md`. Er nennt die Entscheidungen E13, E14, E17, E18, E19 und E22 bis E24 des Plans mit Begründung und den verworfenen Wegen: Selbststart beim ersten Aufruf mit Leerlauf-Ende, Besitzer ohne Token, Tokens nur über Fenster oder Handy, eine dauerhaft am Token gespeicherte Stufe. Er legt den Namen des Befehls fest, der eine Stufe neu erteilt.
  - Prüfung: review · Der ADR deckt sich mit den Zeilen E13 bis E24 des Plans, keine Entscheidung fehlt oder ist neu außer dem Namen des Befehls · manual
- [ ] Der ADR sagt, was er ergänzt und was bleibt: `0030-minimap-ohne-fenster` („keine Verbindung von außen“), `0034-agenten-api-nach-anwendungsfaellen` (die CLI startet die App nie; der Name `minimap auth` wird `minimap token`), agenten-zugriff/15 Kriterium 4 („nie still aus der CLI“); `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` („kein Daemon“) gilt weiter. Die ergänzten ADRs bekommen einen Nachtrag mit Verweis auf den neuen.
  - Prüfung: review · Jeder genannte ADR trägt den Nachtrag; der Verweis nennt den Dateinamen, nicht nur die Nummer · manual
- [ ] Der ADR nennt die Grenze von E13 wörtlich: Die Prüfung auf ein interaktives Terminal und auf ein Token je Session läuft im Programm der CLI; gegen einen Prozess im selben Benutzerkonto schützt sie nicht.
  - Prüfung: review · Der Absatz steht unter den Folgen des ADR · manual
- [ ] `GLOSSARY.md` hat je einen Eintrag für die Wörter, die der ADR braucht und die dort fehlen (mindestens Operationskatalog, Tor, lokale Tür, Kern ohne Fenster); kein zweites Wort für dieselbe Sache.
  - Prüfung: standard · Jedes Wort des ADR aus dieser Liste steht im Glossar, der Test der Glossar-Verweise läuft durch · manual
- [ ] Der Abschnitt „Zielarchitektur“ in `docs/architecture.md` nennt den ADR als Quelle an den Regeln, die er trägt, und die Zeile „Kern ohne Fenster mit API“ unter „Weg dorthin“ nennt die Tickets 31 bis 37; die Prüfung der Verweise des Abschnitts meldet keine toten Links.
  - Prüfung: standard · Prüfung der Verweise des Abschnitts ohne Befund · manual

## Comments
