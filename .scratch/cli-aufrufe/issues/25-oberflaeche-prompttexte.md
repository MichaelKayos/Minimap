---
stage: verify
---

# 25: Prompttexte bearbeiten und zurücksetzen in den Einstellungen

**What to build:** Der abgenommene Clickdummy als Reiter „Prompt-Texte“ in Einstellungen › Workflow › Vorlagen: jeder Prompttext je Sprache sichtbar, überschreibbar und zurücksetzbar, mit Gründen als Wort.

**Type:** task

**Blocked by:** 15, 24

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Wie im abgenommenen Clickdummy; Texte der Oberfläche nur aus `src/shared/i18n/de/` und `en/`.
  - Prüfung: review · Vergleich mit dem Clickdummy in der App · studio
- [x] Speichern, Zurücksetzen je Text und je Sprache; der nächste Prompt nimmt den gespeicherten Text.
  - Prüfung: standard · Komponententest mit der Fake-API und E2E-Journey mit Fake-CLI: geänderter Text erscheint im stdin · manual
  - Beleg: test · PromptTextsTab.test.ts speichert und setzt je Sprache zurück; E2E prompttext-anpassen: geänderter Text im stdin der Ersatz-CLI · 7d8ee0892
- [x] Jeder Grund steht als Wort am Text.
  - Prüfung: standard · Komponententest je Grund · manual
  - Beleg: test · PromptTextsTab.test.ts: „Speichern“ je Grund als Wort abgewiesen, „nicht gespeichert“ · 7d8ee0892
- [x] Live geprüft bei 1280 und 1030 px.
  - Prüfung: standard · Screenshots im Ticket · studio
  - Beleg: manuell · npm run live, Bilder live-*-1280/1030.png unter prototype/prompttexte/shots · 5bc799fea
- [x] Gesperrte Teile und Platzhalter stehen als Marken unter dem Feld und zeigen beim Tippen „fehlt“ oder „unbekannt“; „Speichern“ weist mit dem Grund ab; `block.untrusted` ist ganz schreibgeschützt (Q34).
  - Prüfung: standard · Komponententest je Grund und für `block.untrusted` · manual
  - Beleg: test · PromptTextsTab.test.ts: Marken „fehlt“/„unbekannt“, Abweisung je Grund, block.untrusted nur lesend · 7d8ee0892
- [x] Übrige Entscheidungen aus Q39: ausdrückliches „Speichern“ je Text und Sprache, Kennungen statt Namen, `ollama.result.*` als eigene Gruppe „Ollama: Werkzeugergebnisse“, Geltung „Dieser Rechner“, Sprache nicht merken.
  - Prüfung: review · Vergleich mit dem Clickdummy · studio
  - Beleg: test · PromptTextsTab.test.ts, prompt-texts.node.test.ts, SettingsTemplates.test.ts: Kennung, Ollama-Gruppe, Geltung, Sprache der App · 7d8ee0892
- [x] Der Reiter „Prompt-Texte“ bleibt in der Reiterleiste versteckt, bis dieses Ticket ihn füllt; die Leiste baut 38 (Q38, Q39).
  - Prüfung: standard · Komponententest der Leiste · manual
  - Beleg: test · SettingsTemplates.test.ts: Leiste mit Vorlagen, Prompt-Texte und Variablen, alle mit Inhalt · 7d8ee0892

## Comments
- 2026-12-22 (Abnahme Clickdummy, Orchestrator): Clickdummy 24 abgenommen (Q33); Baureihenfolge: 25 jetzt, zusammen mit 38 (Q38). Kriterium „sichtbar, aber nicht bearbeitbar“ aus 24 gilt als Marken mit Abweisung beim Speichern (Q34); neue Kriterien oben ergänzt.
- 2026-12-22 (Umsetzung, Writer): Reiter gebaut als `src/renderer/src/components/workflow/PromptTextsTab.vue` (mit `PromptTextList`, `PromptTextEditor`, `PromptTextLocks`), reine Logik `src/renderer/src/workflow/prompt-texts.ts`, Wörter unter `workflow.promptTexts` und `settingsPage.machineScope` (de, en). Vertrag und Dienst reichten (`texts`, `override.set`, `override.reset`, `changed`; `checkOverride` im Dienst), nichts neu; der Reiter liest über den Store `prompt-texts` (neu `allViews`). Q34 und Q39 wie im Clickdummy, `ollama.result.*` als Gruppe „Ollama: Werkzeugergebnisse“. Tests: `tests/unit/renderer/src/workflow/prompt-texts.node.test.ts` (13), `tests/unit/renderer/src/components/workflow/PromptTextsTab.test.ts` (18, je Grund einer, `block.untrusted`). Offen: Einbinden in die Reiterleiste von 38 (`SettingsTemplates.vue`), „Dieser Rechner“ im Kopf der Seite je Reiter, E2E mit Fake-CLI (geänderter Text im stdin), Live-Prüfung bei 1280 und 1030 px. Der Clickdummy importiert den Reiter aus `src/`.
- 2026-12-22 (Einbindung, Writer): „Prompt-Texte“ steht fest in der Reiterleiste von 38 (`SettingsTemplates.vue` lädt `PromptTextsTab.vue` mit `defineAsyncComponent` beim ersten Wählen; `TEMPLATES_TABS` in `workflow/templates-tabs.ts`). Das Eintragsmodul `settings-templates-panels.ts` ist weg: ESLint verbietet `vue` in reinen Modulen unter `components/`, fallow einen Import von Komponenten aus `composables/`. Damit ist das Kriterium „bleibt versteckt, bis dieses Ticket ihn füllt“ erfüllt; der Komponententest prüft die volle Leiste. Speichern und Zurücksetzen gehen über den Store `prompt-texts` (`save`, `reset`, architecture/77), nicht mehr direkt aus der Komponente. Im Kopf der Seite steht bei „Prompt-Texte“ „Dieser Rechner“, sonst „Dieser Ordner · <Umgebung>“ (`SettingsPage.vue`, Test in `SettingsTemplates.test.ts`). E2E: `tests/e2e/jobs/16-minimap-einstellen/prompttext-anpassen.e2e.mjs`, Use Case 11 in `job.md`. Sie ändert `inbox.section.role` (de) auf „Rolle (INBOX_REPLY):“, speichert und schickt eine Nachricht ohne Marke. Die Ersatz-CLI antwortet nur, wenn `INBOX_REPLY` im stdin steht, und die Antwort kommt. Nach „Zurücksetzen“ ist die nächste Zustellung „erledigt“, ohne Antwort. `afterEach` setzt den Text über die App zurück. Ersatzteile unverändert. Rot gesehen: Mit Abweichungen im Hauptprozess ausgeschaltet scheitert der Schritt „Der nächste Turn nimmt den gespeicherten Text“. `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen/prompttext-anpassen`: 1 bestanden; ganzer Job 16: 12 bestanden. Live geprüft bei 1280 und 1030 px, alle drei Reiter, ohne Überlauf; der Kopf zeigt die Geltung je Reiter, Liste und Entwurf wie im Clickdummy. Bilder: `.scratch/cli-aufrufe/prototype/prompttexte/shots/live-{templates,prompts,variables}-{1280,1030}.png`. `npm run check:fast -- be431eb9e` grün (534 Dateien, 4006 Tests), `npm run quality:change -- --base be431eb9e` ohne Befund.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in fe60b7d7d, e9306d926, 1a112cd5f, 27ed8bc36, be101847a, 399329d8b, 5bc799fea, a4fc04971, ec10f8362; dazu 026ed9ba7, 429bb6071. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 6 von 7; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Texte nur aus i18n (de/en) belegt; der Abgleich mit Clickdummy 24 steht aus.
  - Von Hand prüfen: Reiter neben Clickdummy 24; Englisch und schmaler Bereich bei 1030 px mit langem Text über der Grenze.
