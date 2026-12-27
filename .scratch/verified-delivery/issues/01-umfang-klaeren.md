# 01: Umfang von Prüfen und Abnehmen klären

**What to build:** Ein Grilling bestätigt oder ändert das Konzept des Epics „Prüfen und Abnehmen“ (Prüfliste, Änderungen prüfen, Abnahme mit Belegen) und entscheidet die offenen Fragen der Spezifikation.

**Type:** grilling

**Status:** resolved

## Abnahmekriterien

- [x] Die Git-Grenze ist entschieden; wird sie verschoben, ist `aenderungen-pruefen/01` (ADR und `PRODUCT.md`) freigegeben, sonst sind die Tickets des Bereichs angepasst.
- [x] Ort und Format der Belege sind entschieden und in `docs/agents/issue-tracker.md` beschrieben, falls sie ins Ticket gehen (Umsetzung in 03).
- [x] Der Begriff für Belege an Kriterien ist entschieden und im `GLOSSARY.md` festgehalten; ebenso **Prüfliste** und **Prüfnotiz**.
- [x] Ob der Session-Status ein Wort für „zur Prüfung“ bekommt oder die Prüfung am Ticket hängt, ist entschieden (oder an den Clickdummy 02 übergeben).
- [x] Ob es den Begriff **Lauf** gibt, ist entschieden: nicht im ersten Schritt (Q6).
- [x] Die Erfolgsmaße des Epics sind festgelegt.
- [x] Die Entscheidungen stehen in `spec.md` der drei Bereiche; die Tickets sind angepasst, jedes mit Abnahmekriterien.

## Answer

Grilling vom 2026-12-14 in drei Runden (Q1–Q20), alle Empfehlungen angenommen. Die Entscheidungen stehen in [spec.md](../spec.md) unter „Entscheidungen“, die des Diffs in [Änderungen prüfen](../../aenderungen-pruefen/spec.md), die der Prüfliste in [Prüfliste](../../pruefliste/spec.md); `GLOSSARY.md` hat **Beleg** erweitert und **Prüfliste** und **Prüfnotiz** neu. Das Format der Belege beschreibt `docs/agents/issue-tracker.md` mit der Umsetzung in 03.

Angepasst: 02 (eine Variante, Abnahme durch den Nutzer gibt den Bau frei, Test blockiert nicht), 03 bis 05, `aenderungen-pruefen/01`, `/04`, `/05`. Neu: 06 (Review gibt ein Urteil statt zu schließen, auch in `docs/agents/issue-tracker.md` und der Einrichtung). Nächster Schritt: Clickdummy 02.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-IDs G03 bis G08 und G12, User Stories US01 und US02.
- 2026-12-14, erweitert auf das neue Epic `pruefen-und-abnehmen` mit den Bereichen `verified-delivery`, `aenderungen-pruefen` und `pruefliste`; Grundlage zusätzlich die Wissensbasis vom 2026-12-12 (UP-0003, UP-0018, OPP-0003, GAP-0002, GAP-0008, DEC-0006). Das Konzept stand als Vorschlag in `spec.md`.
- 2026-12-14, Grilling Runde 1, alle Empfehlungen angenommen: Q1 drei Features bleiben; Q2 Zeilen-Diff in der App, nur lesend, neues ADR; Q3 Belege im Ticket (Screenshots unter `issues/assets/`, keine langen Logs); Q4 nur der Mensch schließt über „Abnehmen“, eine Review-Session gibt ein Urteil unter `## Comments`; Q5 Session-Status bleibt bei vier Wörtern, „zur Prüfung“ als Chip am Ticket-Bezug; Q6 kein Begriff **Lauf**; Q7 keine Anzeige „unabhängig/selbst“; Q8 Erfolgsmaß ist der Clickdummy-Test (4 von 5), keine eigene Messung, stattdessen Rückblick nach vier Wochen eigener Nutzung.
- 2026-12-14, Grilling Runde 2, alle Empfehlungen angenommen: Q9 Beleg als eingerückte Zeile `  - Beleg: <art> · <text> · <commit>` (Arten `test`, `befehl`, `screenshot`, `commit`, `manuell`; Commit Pflicht außer bei `manuell`; mehrere je Kriterium); Q10 **Beleg** im Glossar auf Kriterien erweitert, neu **Prüfliste** und **Prüfnotiz** (getrennt von **Rückmeldung**); Q11 Änderungen und Stand nur für Tickets mit Worktree; Q12 „veraltet“ grob (anderer Commit oder offene Änderungen); Q13 Belege schreibt nur die Session; Q14 Review-Urteil als `- <Datum>, Review: abnehmen|zurückgeben — <Begründung>`, Vorlage „Review“ umschreiben (neues Ticket 06); Q15 auch `docs/agents/issue-tracker.md` „When reviewing“ und die Vorlage der Einrichtung (06); Q16 nach dem Zurückgeben nur „Neue Session (Nacharbeit)“.
- 2026-12-14, Grilling Runde 3, alle Empfehlungen angenommen: Q17 Wartezeit lokal gemerkt ab dem ersten Sehen in einer Prüfspalte, sonst letzte Änderung der Datei, kein Feld im Ticket; Q18 „zu prüfen“ ist jedes Ticket, dessen Spalte nach `columnOf` eine Prüfspalte ist; Q19 Prüfnotizen bis „Zurückgeben …“ nur lokal; Q20 der Bau wartet auf die Abnahme des Clickdummys durch den Nutzer, der Test mit fünf Personen läuft daneben und blockiert nicht.
