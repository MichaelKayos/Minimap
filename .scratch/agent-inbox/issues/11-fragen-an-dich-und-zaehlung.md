---
resolved_from: ready-for-agent
stage: verify
---

# 11: Fragen an dich und Zählung

**What to build:** Fragen und Entscheidungen an den Nutzer mit Grund, Optionen und Anmerkung; Antworten, Weitergeben und Erledigen; ein Attention-Item je offener Frage und Empfänger in Seitenleiste, Titelzeile und Taskleiste.

**Type:** task

**Blocked by:** 06, 08

**Status:** resolved

Plan: [spec.md](../spec.md), §5.5, §7, Q17, Q20, Q29, Q30, MI-06, MI-12. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [x] Frage im Rahmen wie eine Kachel, die dich braucht: Grund, „Wenn es wartet“, Referenzen, Optionen, Anmerkung; „Antworten“/„Entscheiden“ erst mit einer Wahl; „Weitergeben …“ an einen Agenten; „Erledigen …“ mit Grund.
- [x] Öffnen oder Lesen ändert den offenen Zustand nicht; die Antwort verweist auf die Frage und aktiviert nur zulässige Ziele (MI-06).
- [x] Ein Attention-Item je offener Frage oder Entscheidung und Empfänger; *gescheitert* und *unklar* nur, wenn der Nutzer entscheiden muss; Ungelesen zählt nicht (Q17).
- [x] „n brauchen dich“ in Amber an der Zeile „Inbox“, in Titelzeile und Taskleiste zusammen mit den Sessions; die Zähler über dem Session-Raster zählen nur Sessions (Q30); keine Doppelzählung (MI-12).
- [x] Aus „Was dich braucht“ führt ein Eintrag zur Frage; Tickets ändern sich nur über das Board (Q20).
- [x] Unit-Tests für die Zählung; e2e: Frage beantworten, weitergeben, erledigen.

## Comments

- Fragen speichern Grund, Auswirkung und Optionen optional in question. Antworten, Weitergaben und Erledigungen verweisen als unveränderliche Datei mit question_action auf die Ursprungsfrage. Alte Fragen ohne Optionen nehmen Freitext an.
- Lokale Typprüfung für Hauptprozess, Oberfläche und E2E-Vertrag, 30 gezielte Unit-Tests einschließlich Fensterzählung. Der Fake-E2E-Fall 42 wurde für den gemeinsamen Lauf hinzugefügt und hier nicht ausgeführt.

- Fake-E2E für Antwort, Weitergabe und Erledigen sowie Unit-Tests für die einheitliche Zählung bestanden. Amber am Inbox-Zähler im Windows-Bild geprüft.

- Nachprüfung auf `cd76dd7d`: 26 gezielte Unit- und Komponententests und der neu gebaute Fake-E2E-Fall für Antworten, Weitergeben und Erledigen bestanden. Die Workflow-Abhängigkeiten `agent-inbox/06` und `agent-inbox/08` sind offen. Das Board verweigert deshalb das Schließen von 11.

- Nachprüfung auf `427124dc`: Fake-E2E 42 bestätigte Antworten, Weitergeben und Erledigen (`run-n1VuMQ`). Die Fragen- und Zähltests bestanden. 06 und 08 sind geschlossen.
