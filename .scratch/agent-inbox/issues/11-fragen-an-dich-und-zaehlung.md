# 11: Fragen an dich und Zählung

**What to build:** Fragen und Entscheidungen an den Nutzer mit Grund, Optionen und Anmerkung; Antworten, Weitergeben und Erledigen; ein Attention-Item je offener Frage und Empfänger in Seitenleiste, Titelzeile und Taskleiste.

**Type:** task

**Blocked by:** 06, 08

**Status:** needs-triage

Plan: [spec.md](../spec.md), §5.5, §7, Q17, Q20, Q29, Q30, MI-06, MI-12. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Frage im Rahmen wie eine Kachel, die dich braucht: Grund, „Wenn es wartet“, Referenzen, Optionen, Anmerkung; „Antworten“/„Entscheiden“ erst mit einer Wahl; „Weitergeben …“ an einen Agenten; „Erledigen …“ mit Grund.
- [ ] Öffnen oder Lesen ändert den offenen Zustand nicht; die Antwort verweist auf die Frage und aktiviert nur zulässige Ziele (MI-06).
- [ ] Ein Attention-Item je offener Frage oder Entscheidung und Empfänger; *gescheitert* und *unklar* nur, wenn der Nutzer entscheiden muss; Ungelesen zählt nicht (Q17).
- [ ] „n brauchen dich“ in Amber an der Zeile „Inbox“, in Titelzeile und Taskleiste zusammen mit den Sessions; die Zähler über dem Session-Raster zählen nur Sessions (Q30); keine Doppelzählung (MI-12).
- [ ] Aus „Was dich braucht“ führt ein Eintrag zur Frage; Tickets ändern sich nur über das Board (Q20).
- [ ] Unit-Tests für die Zählung; e2e: Frage beantworten, weitergeben, erledigen.

## Comments
