# 03: Zählen, wie unbeaufsichtigte Läufe enden

**What to build:** Bevor Grenzen gelten, braucht es eine Zählung: Wie lange laufen Autopilot-Läufe, wie viele überschreiten eine Dauerschwelle, und wie viele enden grün, rot, *hängengeblieben* (Worktree ohne lebende Session, Q13) oder später an einer Grenze? Die Laufhistorie kennt keine Tokens und Kosten; Kostenüberschreitungen zeigt diese Zählung nicht. Ein Stopp an einer Grenze bekommt ein eigenes Ausgangswort und zählt nicht als *hängengeblieben*.

**Type:** research

**Status:** resolved

[Spec](../spec.md) · [always-on-agents](../../always-on-agents/spec.md) · `src/main/autopilot/runs-store.ts` · Story-Vorschlag STORY-02 der Recherche ITER-01

## Abnahmekriterien

- [x] Festgelegt ist, welche Felder aus der vorhandenen Laufhistorie reichen und was fehlt. Inhalte von Sessions werden nicht gelesen.
  - Prüfung: review · Liste der Felder · manual
  - Beleg: manuell · Feldliste unter `## Answer`, gelesen aus `src/shared/autopilot/runs.ts` und `src/main/autopilot/runs-store.ts`; keine Sessioninhalte gelesen
- [x] Der Product Owner hat eine Dauerschwelle und ein Erfolgsmaß für Grenzen festgelegt, etwa weniger Läufe über der Schwelle, die ohne Ergebnis enden.
  - Prüfung: critical · Nutzer bestätigt Schwelle und Maß · manual
  - Beleg: manuell · Nutzer am 2026-12-19: 60 Minuten, nach der Zählung (EXP-01) auf das 90. Perzentil; Maß ohne *Check rot*
- [ ] Das Wort für einen Stopp an einer Grenze ist mit [laufgrenzen/01](01-grenzen-je-ebene.md) abgestimmt und steht im Katalog in Deutsch und Englisch.
  - Prüfung: standard · Eintrag im Katalog · manual

## Comments

### 2026-12-19 · Vorschläge für die zwei Kriterien, die der Nutzer entscheidet

Nichts davon ist entschieden; beide Kriterien bleiben offen.

**Dauerschwelle (Kriterium 2, critical).** Vorschlag: **60 Minuten** zwischen `start` und `end`, als Startwert. Begründung: Eine Zahl aus Messwerten gibt es noch nicht (die Auswertung EXP-01 aus laufgrenzen/01 steht aus, nach Freigabe durch den Nutzer). Darum: erst zählen, dann festlegen; die Schwelle auf das 90. Perzentil der Läufe, die in Prüfung enden, setzen und auf eine runde Zahl legen (30, 45, 60, 90 Minuten). Fällt die Zählung nicht aus, gilt 60. Die Konzept-Grenze „10 Minuten“ aus always-on-agents ist für Ticket-Läufe zu kurz und bleibt weggelassen (Q28).

**Erfolgsmaß für Grenzen (Kriterium 2, critical).** Vorschlag: der Anteil der Läufe, die **ohne Ergebnis enden**, also *hängengeblieben* oder über der Schwelle ohne *in Prüfung*, gemessen je 20 abgeschlossene Läufe (mehr hält der Verlauf nicht, siehe Lücken). Grenzen gelten als Erfolg, wenn
1. dieser Anteil sinkt (Läufe, die sonst stundenlang offen blieben, enden mit einem Wort), und
2. kein Lauf mehr ohne Wort endet: Jeder Lauf über der Schwelle endet in einem der Ergebnisse, nie still.
Gegenmaß, damit Grenzen nicht nur abschneiden: der Anteil *in Prüfung* darf nicht fallen. Dem Nutzer vorzulegen: reicht „ohne Ergebnis“ oder soll der Anteil *Check rot* mit hinein?

**Wort für den Stopp an einer Grenze (Kriterium 3, standard).** Der Katalog hält die Ergebnisse als Kleinschreibung in `status.autopilotRun` (`src/shared/i18n/de/status.ts`, `…/en/status.ts`, `satisfies Record<RunOutcome, string>`), Dialogüberschrift getrennt in `autopilot.ts`. Vorschlag in diesem Stil:

| Schlüssel (`RUN_OUTCOMES`) | Deutsch | Englisch |
|---|---|---|
| `limit-stopped` | `an Grenze gestoppt` | `stopped at limit` |

Alternativen: DE „Grenze erreicht“ (EN „limit reached“), verworfen: klingt nach Hinweis, nicht nach Ende. Die Art der Grenze (Zeit, Turns, Kosten) als eigener Zusatz neben dem Wort, nicht als drei Wörter, damit der Katalog klein bleibt und `laufgrenzen/01` die Gründe frei wählen kann. Abstimmung mit [01](01-grenzen-je-ebene.md): Dort steht noch kein Wort; 01 sollte dieses übernehmen oder ändern, bevor der Katalog es trägt. *Hängengeblieben* bleibt getrennt (Q13). **Der Katalogeintrag ist eine Codeänderung** (`RUN_OUTCOMES`, Valibot-Picklist, beide Kataloge, Farbe nach Q34) und deshalb nicht Teil dieser Recherche; Kriterium 3 bleibt offen, bis er umgesetzt ist.

### 2026-12-19 · Entscheidungen des Nutzers

- Schwelle 60 Minuten ab jetzt; nach der Zählung (EXP-01, laufgrenzen/01) auf das 90. Perzentil gerundet.
- Erfolgsmaß wie vorgeschlagen, ohne *Check rot*: Rot ist ein Ergebnis mit Wort, Grenzen sollen Hänger fangen.
- Wort `limit-stopped` (DE „an Grenze gestoppt“, EN „stopped at limit“) mit der Art der Grenze als Zusatz. Der Katalogeintrag kommt mit dem Bau der Grenzen aus [01](01-grenzen-je-ebene.md); Kriterium 3 geht dorthin über und bleibt hier offen.
- Folgeticket [04](04-zaehlprotokoll.md) für ein Zählprotokoll, weil der Verlauf nur 50 Läufe je Umgebung hält.

## Answer

Stand 2026-12-19. Quelle: `src/shared/autopilot/runs.ts` (`AutopilotRun`, `RUN_OUTCOMES`, `readAutopilotRuns`), `src/main/autopilot/runs-store.ts` (`userData/autopilot-runs.json`, je Umgebung höchstens `MAX_RUNS` = 50 Läufe) und always-on-agents Q13, Q21, Q33, Q41, Q65. Gelesen wurde nur der Code, keine Verlaufsdatei und keine Session.

### Was die Historie hat

| Feld | Inhalt | Wofür |
|---|---|---|
| `ticket` | Pfad des Tickets | Läufe je Ticket |
| `title?` | Titel, sobald das Board das Ticket zeigt | Anzeige |
| `start` | ms seit 1970 | Dauer |
| `end?` | fehlt bei offenen Läufen (*läuft*, *braucht dich*) | Dauer |
| `result` | `running`, `in-review`, `check-red`, `needs-you`, `stuck`, `prepare-failed`, `start-failed` | Ausgang |
| `reason?` | Grund eines gescheiterten Starts | Start gescheitert nach Ursache |
| `manual?` | Start über „Erneut starten“ | Wiederholungen getrennt zählen |
| `sessionId`, `worktree` (aus `StartFailureFacts`) | Verweis, kein Inhalt | Zuordnung |
| `output`, `affected`, `checkRedSeen` | Ausgabe des gescheiterten Schritts, Hilfsfelder | nicht zum Zählen |

### Was damit zählbar ist

- **Dauer:** `end - start` für jeden abgeschlossenen Lauf; Median, Perzentile und die **Zahl über einer Schwelle**. Offene Läufe: `now - start`, getrennt ausweisen.
- **Grün:** *in Prüfung* (`in-review`). Das ist „in der Prüfspalte oder geschlossen“, nicht „geprüft“. Wortwahl in der Zählung: „in Prüfung“, nicht „grün“.
- **Rot:** *Check rot* (`check-red`) für einen roten Check; *Vorbereitung gescheitert* und *Start gescheitert* (Dauer 0, `end` = `start`) getrennt davon.
- **Hängengeblieben:** `stuck`, getrennt von den übrigen. Dazu gehört auch ein Lauf, den ein neuer Start desselben Tickets abschloss (`startedRun`).
- **Braucht dich:** offen, ohne Ende.
- **An einer Grenze gestoppt:** noch nicht zählbar; es gibt kein Ergebnis dafür (siehe Lücken).

### Was fehlt

1. **Tokens, Kosten, Turns:** nicht in der Historie (bekannt). Kostengrenzen zeigt die Zählung nicht; Turns und Kontext sind auch nicht da.
2. **Ergebnis „an einer Grenze gestoppt“:** `RUN_OUTCOMES` kennt es nicht; heute würde ein Stopp als *hängengeblieben* gelten (Session beendet → `stuck`). Neues Wort nötig, sonst verfälscht es die Zahl *hängengeblieben*.
3. **Stopp durch den Nutzer:** Eine vom Nutzer beendete Session gilt auch als *hängengeblieben*; ein Stopp von Hand lässt sich nicht von einem Absturz trennen.
4. **Zeitpunkt von `end` ist der Moment der Beobachtung,** nicht des tatsächlichen Endes: Der Wächter liest alle 30 Sekunden und nur bei offenem Fenster (Q10). Bei *hängengeblieben* und *Check rot* kann die Dauer zu lang sein; `lateReview` (Q65) setzt `result` und `end` nachträglich neu. Dauern sind darum auf etwa eine Minute genau, bei geschlossenem Fenster auch deutlich ungenauer.
5. **Nur 50 Läufe je Umgebung:** Eine Zählung über Wochen ist nicht möglich; Schwelle und Maß brauchen entweder eine Auswertung in kurzen Abständen oder ein Zählprotokoll mit Summen (Folgeticket, nicht hier).
6. **Ein Lauf je Ticket offen:** Ein neuer Start schließt den alten als *hängengeblieben*; Wiederholungen eines Tickets zählen als je ein Lauf (`manual` hilft beim Trennen).
7. **Keine Gesamtzeit je Ticket** über mehrere Läufe und keine Zeit, die ein Lauf auf *braucht dich* wartete (nur das Endergebnis; die Wartezeit steckt in der Dauer).
8. **Keine Ebene und keine Grenze am Lauf:** Wer das Limit setzte (Ebene T, N, M, H; [01](01-grenzen-je-ebene.md)), steht nirgends. Ein Feld für die Art der Grenze (Zeit, Turns, Kosten) gehört zum neuen Ergebnis.

### Folge

Zählbar ist heute: Dauer, Zahl über der Schwelle, Ausgang *in Prüfung*, *Check rot*, *hängengeblieben*, Start gescheitert. Nicht zählbar: Stopp an einer Grenze, Kosten, Turns. Schwelle und Erfolgsmaß sowie das Wort stehen als Vorschläge unter „Comments“ und brauchen die Entscheidung des Nutzers.
