# 33: Grilling: Verzeichnis der Vorlagenvariablen und neue Variablen

**What to build:** Der Nutzer entscheidet den Vorschlag der Spec zu den Vorlagenvariablen (viertes Teil); Liste, Unbekanntes, Erweiterungen und Ort sind entschieden (Q12, Q13), der Rest in Q17.

**Type:** grilling

**Blocked by:** 01

**Status:** resolved

## Abnahmekriterien

- [x] Liste der neuen Variablen entschieden: `branch`, `base` (auch außerhalb von Worktrees), `feature`, `feature-ordner`, `epic-titel`, `projekt`, `umgebung`, `datum`, `sprache`, `anbieter`, `modell`, `ticket-titel`, `ticket-status`, `ticket-typ`, `spalte` (Q12).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Unbekanntes bleibt stehen wie heute; Erweiterungen tragen in der ersten Fassung keine Variablen ein (Q12).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Ort entschieden: Einstellungen › Workflow › Vorlagen, Reiter „Vorlagen“, „Prompt-Texte“, „Variablen“ (Q13).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Entschieden, ob Variablen in Zusatzargumenten und Zusatzvariablen des Aufrufs gelten (Vorschlag: nur Kontext ohne Ticketinhalte).
  - Prüfung: critical · Entscheidung des Nutzers in der Spec · manual
- [x] Tickets 34–39 an die Entscheidungen angepasst.
  - Prüfung: standard · Tickets geprüft · manual

## Comments

- 2026-12-21: Q12 und Q13 beantwortet und in Spec, ADR 0046 und den Tickets 36–38 eingetragen.
- 2026-12-21: Rest entschieden (Q17): Zusatzargumente und Zusatzvariablen nehmen nur `projekt`, `umgebung`, `branch`, `base`, `anbieter`, `modell`, `datum`, `sprache`; keine Variablen aus Ticket oder Feature.
