# Befunde: E2E-Gerüst, erwarteter Fehler ohne claude (a05c35a27, kein Ticket)

Gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Geprüfter Stand: `a05c35a27`, Branch `pr-369/stand`. Kein P0, kein P1: Diese Änderung hält kein Paket auf. **Behebung:** offen

Der Wettlauf in `ordner-oeffnen.e2e.mjs` ist am Code schlüssig behoben. Der Beleg in einem E2E-Lauf steht aus.

## GERUEST-1. P2 · Ausnahme gilt für den ganzen nächsten Fall

**Stelle:** tests/e2e/support/logged-errors.mjs:140-141 (`beginCaseErrors`)

**Befund:** Die Ausnahme soll den Fehler der ersten Abfrage zwischen zwei Fällen erlauben. Sie deckt aber auch jeden passenden Fehler im folgenden Fall selbst, obwohl `claude` da wieder vorhanden ist. Passend heißt: Operation „Status der Sessions abfragen“ und Text `ENOENT`, also auch ein Dateifehler. Betroffen ist nur der erste Fall nach dem Übergang.

**Vorschlag:** Fehlte `claude` nur in der Pause (`claudeWasMissing && !claudeMissing`), die Erlaubnis auf Fehler aus der Pause (`beforeCase`) begrenzen und das Muster auf `spawn claude ENOENT` verengen. Unit-Test: derselbe Fehler im Fall selbst bleibt unerwartet.

**Gegenprüfung:** Nachgestellt, `finishCaseErrors()` ergibt `[]`; vor dem Commit wäre der Fall rot gewesen. Beim Beheben bedenken: `ensureClaude()` wartet nicht auf eine schon laufende Abfrage. Trifft ihre Zeile knapp nach Fallbeginn ein, wäre der Fall mit reinem `beforeCase` wieder zeitabhängig rot.

## GERUEST-2. P2 · Übergabe von Fall zu Fall ist nicht getestet

**Stelle:** tests/unit/scripts/e2e-logged-errors.test.ts:22-43; tests/e2e/support/logged-errors.mjs:166

**Befund:** Ohne die Zeile `noteClaudeBetweenCases({ claudeMissing })` in `finishCaseErrors` bleiben alle drei Tests grün. Kein Test ruft `finishCaseErrors({ claudeMissing: true })` auf. Das Verhalten selbst stimmt heute.

**Vorschlag:** Einen Fall ergänzen: `beginCaseErrors({ claudeMissing: true })`, `finishCaseErrors({ claudeMissing: true })`, die Abfrage scheitert, `beginCaseErrors({ claudeMissing: false })`, `finishCaseErrors()` ergibt `[]`.

**Gegenprüfung:** Mutation in einer Kopie nachgestellt, 3 von 3 Tests grün.

## GERUEST-3. P2 · Teststrategie und ein Kommentar nennen die alte Regel

**Stelle:** docs/e2e-teststrategie.md:97; tests/e2e/eigenschaften/mcp-endpunkt-endet-mit-der-app.e2e.mjs:27-30

**Befund:** Die Strategie erlaubt den Fehler nur, „solange die Ausgangslage ‚claude fehlt‘ besteht“. Seit dem Commit gilt er auch im nächsten Fall. Der Kommentar in `mcp-endpunkt…` begründet sein `rm` mit genau dem Fall, den das Gerüst jetzt abdeckt.

**Vorschlag:** Beide Stellen an die Lösung von GERUEST-1 anpassen.

**Gegenprüfung:** Beide Stellen gelesen und bestätigt.

## Widerlegt

- **Ein übersprungener Fall verbraucht die Ausnahme:** an den Funktionen nachstellbar, im Bestand nicht erreichbar (`test.fixme` zur Laufzeit gibt es nur in `tests/e2e/real/`) und vor dem Commit genauso.
