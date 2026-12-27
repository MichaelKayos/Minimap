---
stage: verify
---

# 18: Inbox über das Prompt-Modul

**What to build:** Der Rahmen der Inbox (Rolle, „Allowed recipients:“, Werkzeugsatz; `agent-inbox/delivery-policy.ts:138`, `managed-context.ts`) kommt aus dem Katalog; das Kürzen je Abschnitt nimmt den Schutzsatz.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `inbox.frame` und die Abschnittsnamen in de und en im Katalog; `profile.body` und Vorlage bleiben Inhalte des Nutzers, eingesetzt über Platzhalter.
  - Prüfung: standard · wörtliche Tests je Abschnitt, en ohne Unterschied zur Aufzeichnung · manual
- [ ] Verweise und Verlauf gehen als `PromptInput`; das Kürzen je Abschnitt (Kopf, `[…]`, Ende) kommt aus `clip.ts`, der alte Weg „Ende behalten“ ist weg.
  - Prüfung: standard · `managed-context.test.ts`, `delivery-policy.test.ts` grün · manual
- [x] `delivery-policy.ts` und `managed-context.ts` enthalten keinen festen Wortlaut mehr.
  - Prüfung: review · Suche im Code · manual
  - Beleg: commit · delivery-policy.ts und managed-context.ts ohne Wortlaut, nur shared/prompts/inbox.ts · 966c69935

## Comments
- 2026-12-21 (Umsetzung, Writer): Rahmen `inbox.frame`, `inbox.delegation` und `inbox.section.*` in de/en im Katalog, Zusammensetzung in `src/shared/prompts/inbox.ts` (Auftrag als `PromptInput`, Kürzen je Abschnitt mit `clip`, „History truncated:“ entfällt); Sprache über `InboxParts.prompts` → `DeliveryRuntime.promptText`; en gleich den Aufzeichnungen, de neu unter `fixtures/prompts/inbox-*/*.de.txt`.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in fae5b1075, 966c69935, 7f68f68a5, 90ad01b8d, 56160c041. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 1 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Rahmen und Abschnittsnamen de/en belegt (recordings/inbox-languages.test.ts, inbox-sections.test.ts); Rolle (`profile.body`) und Vorlage kommen nicht über Platzhalter, sondern werden hinter den Abschnittsnamen gehängt; Kriterium 2: Auftrag als `PromptInput` und Kürzen über `clip` belegt (shared/prompts/inbox.test.ts); der Verlauf geht als einfache Einträge `{from, body}` hinein, nicht als `PromptInput`.
  - Von Hand prüfen: eine deutsche Inbox-Zustellung in der App; entscheiden, ob die Abweichungen in Kriterium 1 und 2 gelten.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Kriterien 1 und 2 bleiben offen, in Folgeticket 43 verschoben (Rolle und Vorlage über Platzhalter des Katalogs, Verlauf als `PromptInput`). Das Ticket bleibt in der Prüfspalte.
