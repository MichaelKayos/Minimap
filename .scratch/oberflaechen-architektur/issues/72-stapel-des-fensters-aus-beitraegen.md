# 72: Stapel des Fensters aus Beiträgen

**What to build:** Die Freigabe-Anfragen des Agentenzugriffs und der leise Vorschlag eines Agenten stehen als Beitrag ihrer Kern-Erweiterung im Stapel des Fensters; `OperationStack.vue` importiert dafür keinen Bereich mehr.

**Type:** task

**Blocked by:** 14, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 4 · Entscheidungen 36, 40, 66, 93

**Anforderungen:** A2, A21

**Geteilte Dateien:** `components/frame/OperationStack.vue`, `src/renderer/src/plugins/define.ts`.

## Abnahmekriterien

- [ ] Ein Behälter für den Stapel des Fensters nimmt Komponenten nur von Kern-Erweiterungen und nur für das, was dort heute steht: die Freigabe-Anfragen und den leisen Vorschlag eines Agenten.
  - Prüfung: standard · Unit-Test: Ein Manifest einer Nutzer-Erweiterung mit diesem Beitrag wird abgelehnt (`readManifest`, Entscheidung 108) · test
- [ ] `OperationStack.vue` importiert `agent-access/AccessRequests.vue` nicht mehr; die Erweiterung `agent-access` meldet die Anfragen an.
  - Prüfung: standard · Erlaubnisliste aus Ticket 17 um diese Zeile kürzer · test
- [ ] Eine Freigabe-Anfrage erscheint, lässt sich beantworten und wird angesagt wie vorher; fällt die Erweiterung aus, fehlt nur ihr Beitrag.
  - Prüfung: critical · Bestehende Tests der Freigaben grün; ein Test mit fehlgeschlagener Erweiterung · test
- [ ] `docs/architecture.md` und das Glossar („Region“) nennen den Behälter mit seiner Grenze.
  - Prüfung: standard · Text gegen die Entscheidungen 66 und 93 abgeglichen · manual
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, seit #351 steht im Stapel auch der leise Vorschlag eines Agenten (agenten-zugriff/10). Ihn zeigt `AccessRequests.vue`; ob etwas wartet, sagt `waiting` in `stores/agent-access`. Der Beitrag muss also Vorschlag und Anfrage tragen, angenommen mit Entscheidung 93.
- 2026-12-25, Abgleich mit `main` ([Bericht](../../../docs/review/abgleich-main-inhalte-app-rahmen-2026-12-25.md)), vor dem Bau zu klären: Der Stapel steht heute nur bei `notices.stackShown || access.waiting`. `windowStack` sagt dem Rahmen nicht, dass etwas wartet; ohne das bliebe eine Freigabe-Anfrage unsichtbar. Vorschlag: `waiting: () => boolean` im Beitrag. Dazu sperrt `below` „Erteilen“ kurz, wenn ein Hinweis die Karte verschiebt; das muss bleiben und braucht einen Test.
