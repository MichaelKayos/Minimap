---
stage: ready
---

# 43: Inbox: Rolle, Vorlage und Verlauf über den Katalog

**What to build:** Die Inbox setzt Rolle (`profile.body`) und Vorlage über Platzhalter der Prompttexte `inbox.*` ein und gibt den Verlauf als `PromptInput` hinein, sodass sich Aufbau und Reihenfolge der Inbox-Texte im Katalog bearbeiten lassen. Folgeticket von 18, Kriterien 1 und 2 (Nutzerentscheidung 2026-12-23).

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

## Einstiegspunkte (Stand `origin/main` 2c058952d)

- `src/shared/prompts/inbox.ts:17-33`: `InboxEntry { from, body }` und `InboxPrompt` (Rolle, Vorlage, Verlauf).
- `src/shared/prompts/inbox.ts:59-71`: `legacyInboxPrompt` hängt Rolle, Vorlage und Empfänger hinter `inbox.section.role`; der Verlauf wird als Text `from + '\n' + body` zusammengesetzt.
- `src/shared/prompts/inbox.ts:74-91`: `managedInboxPrompt`, dasselbe je Abschnitt mit eigenen Grenzen (Rolle und Vorlage 8192 Bytes, je Eintrag des Verlaufs 1250 Bytes).
- `src/shared/prompts/texts/ids.ts:38-53`: die Kennungen `inbox.*`; `inbox.section.role` hat heute keine Platzhalter, `inbox.section.history` und `inbox.section.recent-history` auch nicht.
- `src/shared/prompts/texts/de/index.ts` und `src/shared/prompts/texts/en/index.ts`: die Wortlaute.
- `src/shared/prompts/text-of.ts:24-28`: `fillPlaceholders`, ein Durchgang `replaceOnce`, eingesetzte Werte werden nicht noch einmal gelesen.
- Aufrufer: `src/main/agent-inbox/delivery-policy.ts:141-162` (`turnPrompt`, alter Weg), `src/main/agent-inbox/managed-context.ts:35-53` (verwalteter Weg).
- Aufzeichnungen: `fixtures/prompts/inbox-legacy/`, `fixtures/prompts/inbox-managed/`; Tests `tests/unit/main/prompts/recordings/inbox-*.test.ts`, `tests/unit/shared/prompts/inbox.test.ts`, `tests/unit/main/agent-inbox/delivery-policy.test.ts`, `managed-context.test.ts`.

## Abnahmekriterien

- [ ] Die Texte der Rolle tragen Platzhalter für Rolle und Vorlage (etwa `{{role}}`, `{{template}}` in `inbox.section.role`, in de und en), eingetragen unter `placeholders` in `PROMPT_TEXT_SPECS` (dort Pflicht, `catalogue.ts:82`); eine Abweichung ohne sie weist `checkOverride` mit `placeholder-missing` ab.
  - Prüfung: standard · Unit-Test von `checkOverride` mit und ohne die Platzhalter · manual
- [ ] Rolle und Vorlage setzt `fillPlaceholders` ein, nicht das Anhängen in `inbox.ts`; ein `{{…}}` in Rolle, Vorlage, Auftrag oder Verlauf bleibt wörtlich stehen (keine zweite Runde).
  - Prüfung: standard · Unit-Test mit `{{from}}` und `{{role}}` im Text des Profils · manual
- [ ] Der Verlauf geht als `PromptInput` je Eintrag in `InboxPrompt.history` (Text der Nachricht, ihre Verweise wie beim Auftrag über `assignmentInput`), der Absender daneben; `inbox.ts` baut keinen Verlaufstext mehr aus `from` und `body` von Hand, Absender und Text stehen über einen Prompttext mit Platzhaltern (etwa `inbox.section.history-entry` mit `{{from}}`).
  - Prüfung: review · Suche im Code, Typ von `InboxPrompt.history` · manual
- [ ] Das Kürzen je Abschnitt bleibt wie heute (`clip` in Bytes, Kopf, `[…]`, Ende; Budgets 8192, 2048, 24576, 4096, 1250 je Eintrag; der alte Weg nimmt den Rest bis `TURN_LIMIT_BYTES` nach `turn.decision`); gekürzt wird der eingesetzte Wert, nicht der Rahmen.
  - Prüfung: standard · `shared/prompts/inbox.test.ts` und `inbox-sections.test.ts` grün · manual
- [ ] Die englischen Aufzeichnungen unter `fixtures/prompts/inbox-legacy/` und `inbox-managed/` bleiben Byte für Byte gleich; eine gewollte Änderung (de oder en) steht als sichtbarer Unterschied der Aufzeichnung im selben Commit und in `docs/breaking-changes.md`.
  - Prüfung: standard · wörtliche Tests `recordings/inbox-*.test.ts` · manual
- [ ] In Einstellungen › Workflow › Vorlagen › Prompt-Texte zeigt der Text der Rolle die neuen Platzhalter als Marken; Aufbau und Reihenfolge von Rolle, Vorlage und Empfängern lassen sich dort ändern und zurücksetzen.
  - Prüfung: standard · Komponententest oder `npm run live` · manual

## Comments
