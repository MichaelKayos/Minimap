# 86: Einzweck-Plätze des Fensters: `studioFrame` als Fähigkeit, `openQuestion` als Operation `inbox.question.show`

**What to build:** Die zwei Einzweck-Plätze des Fensters verschwinden aus `PluginSlots`: `studioFrame` wird eine Fähigkeit des Fensters, `openQuestion` die Operation `inbox.question.show` (E139).

**Type:** task

**Blocked by:** 56, workflow-board/68, agenten-zugriff/43, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 97, 139, 147, 166

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Erklärt in `src/renderer/src/frame/plugin-slots.ts`; Abschnitt 4 der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Die Plätze `studioOffer`, `studioProposals`, `nativeChat` und `terminalSession` sind derselbe Fall und gehören zu Ticket 62 von Pull Request #357. Den Platz des Hauptprozesses baut 87.

**Wartet auf:** Pull Request #357, Ticket 13 (E147)

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `studioFrame` ist eine Fähigkeit des Fensters mit der Regel „einer“; ist `design-studio` aus, bietet sie niemand an, und der Rahmen bleibt leer.
  - Prüfung: standard · Komponententest mit dem Schalter der Erweiterung · manual
- [ ] `inbox.question.show` zeigt eine Frage der Inbox im Fenster (Wirkung `navigate`, Stufe nach E121); ohne Fenster antwortet sie `no-window`, bei abgeschalteter Inbox mit einem geschlossenen Grund.
  - Prüfung: standard · Test je Fall · manual
- [ ] `PluginSlots` nennt `studioFrame` und `openQuestion` nicht mehr.
  - Prüfung: standard · Typecheck; Suche ohne Treffer · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] Eine Tabelle im Ticket oder in `docs/erweiterungs-api.md` nennt je Behälter der Oberfläche und je Herkunft (Kern, Nutzer), wer dort beitragen darf, über alle Plätze und `CAPABILITY_NAMES` (aus erweiterungen/38, E166).
  - Prüfung: review · Tabelle; Abgleich mit `CAPABILITY_NAMES` · manual

## Comments
