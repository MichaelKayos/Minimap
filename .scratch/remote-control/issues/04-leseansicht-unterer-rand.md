---
stage: verify
---

# 04: Leseansicht am Rechner: Wege unten, Verlauf lesbar

**What to build:** Die Leseansicht zeigt unten, dass und warum man nur liest, mit „Übernehmen“ oder „Fortsetzen“; eigene Nachrichten haben eine Fläche.

**Type:** task

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 7, 8, 11

**Anforderungen:** A4

## Hinweise zum Bau

- Entwurf: `prototype/leseansicht/LeseansichtNeu.vue`. „In neuem Chat fortsetzen“ kommt erst mit 07.
- Ursache der fehlenden Fläche: `MarkdownView` hat mehrere Wurzeln, die Scope-ID des Elternteils kommt nicht an. `ReadingRow` nutzt auch `ProfileHistoryRows.vue`; dasselbe Muster steht in `agent-inbox/InboxMessageBody.vue`.
- Betroffene Tests: `ReadingView.test.ts`, `ReadingView.ssr.test.ts`, `SessionHeader*.test.ts`, `reading.node.test.ts` (`liveLine`), E2E `beendete-fortsetzen` und `beendete-nachlesen`.

## Abnahmekriterien

- [x] Unten stehen „Nur lesen“, der Ort und die Knöpfe; die Zeile über dem Verlauf und „Übernehmen“ im Kopf gibt es in der Leseansicht nicht mehr.
  - Prüfung: standard · Komponententest und Bild bei 1030 und 420 px · studio
  - Beleg: test · tests/unit/renderer/src/components/sessions/ReadingView.test.ts („sagt unten, dass man nur liest und wo die Session läuft“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/components/sessions/SessionHeader.ssr.test.ts („hat in der Leseansicht weder „Fortsetzen“ noch „Übernehmen“: Beides steht dort unten (remote-control/04)“) · 19248692c
  - Beleg: manuell · Bilder bei 1030 und 420 px durchgesehen · 19248692c
- [x] „Übernehmen“ erscheint genau einmal und nur bei Claude im Terminal; es kopiert `/bg` und meldet das.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/components/sessions/ReadingView.test.ts („bietet „Übernehmen“ nur bei Claude im Terminal an, genau einmal in der ganzen Ansicht“, „sagt nicht „Kopiert“, wenn der Hauptprozess nichts kopiert hat (reliability/06)“) · 19248692c
- [x] Eine beendete Session zeigt „Fortsetzen“ genau einmal, unten, als Hauptknopf.
  - Prüfung: standard · Komponententest, E2E `beendete-fortsetzen` · manual
  - Beleg: test · tests/unit/renderer/src/components/sessions/ReadingView.test.ts („zeigt bei einer beendeten Session „Fortsetzen“ genau einmal, unten, als Hauptknopf“) · 19248692c
  - Beleg: test · tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/beendete-fortsetzen.e2e.mjs in der CI bestanden, Lauf 51623081493 · 19248692c
- [x] Eigene Nachrichten haben die Fläche aus dem Entwurf, auch mit gerendertem Markdown.
  - Prüfung: standard · Test, der ohne die Korrektur rot ist · manual
  - Beleg: test · tests/unit/renderer/src/components/sessions/ReadingRow.test.ts („gibt deinen Nachrichten eine Fläche, als Klartext wie als dargestelltes Markdown“) · 19248692c
- [x] Die Statuszeile am Ende des Verlaufs entfällt.
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · tests/unit/renderer/src/components/sessions/ReadingView.test.ts („hat am Ende des Verlaufs keine Statuszeile; der Status steht im Kopf“) · 19248692c

## Comments

- Gebaut in Welle 1 (24884e9e5, 829f2d775), Prüfung am Ende. Offen: E2E und volle Typprüfung aus der CI, Blick in die echte App.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847).
