---
stage: verify
---

# 38: Katalog der Vorlagenvariablen in den Einstellungen

**What to build:** Der abgenommene Clickdummy als Reiter „Variablen“ in Einstellungen › Workflow › Vorlagen: der Katalog liest das Verzeichnis, Beispielwerte kommen aus der aktuellen Umgebung über den Vertrag.

**Type:** task

**Blocked by:** 34, 36, 37

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Wie im abgenommenen Clickdummy; Texte nur aus `src/shared/i18n/de/` und `en/`; eine neue Variable im Verzeichnis erscheint ohne Änderung der Oberfläche.
  - Prüfung: standard · Komponententest mit einer Test-Variable · manual
- [x] Beispielwerte aus der aktuellen Umgebung, nur lesend; ohne Kontext leer.
  - Prüfung: standard · Komponententest mit der Fake-API · manual
  - Beleg: test · TemplateVariableCatalog.test.ts, SettingsTemplates.test.ts: Beispielwerte lesend, ohne Kontext „leer“ · 7d8ee0892
- [x] Der Entwurf einer Vorlage markiert unbekannte Variablen als Wort „unbekannt“ (geändert nach Q35, 2026-12-22: nur Namen, die das Verzeichnis nicht kennt; bekannte, hier ungültige zeigen „gilt hier nicht“).
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · TemplatePromptVariables.test.ts: „unbekannt“ nur für Namen außerhalb des Verzeichnisses · 7d8ee0892
- [x] Live geprüft bei 1280 und 1030 px.
  - Prüfung: standard · Screenshots im Ticket · studio
  - Beleg: manuell · npm run live, live-variables-1280/1030.png unter prototype/prompttexte/shots · 7d8ee0892
- [x] Eine bekannte Variable, die in der gewählten Vorlage nicht gilt, zeigt das Wort „gilt hier nicht“ mit Verweis auf ihren Katalogeintrag; „unbekannt“ nur für Namen, die das Verzeichnis nicht kennt (Q35).
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · TemplatePromptVariables.test.ts, SettingsTemplates.test.ts: „gilt hier nicht“ mit Sprung · 7d8ee0892
- [x] Dieses Ticket baut die gemeinsame Reiterleiste (Vorlagen · Prompt-Texte · Variablen, `.segmented` mit `role="tablist"`) in `SettingsTemplates` mit `KeepAlive`, damit Auswahl und Entwurf beim Wechsel bleiben; „Prompt-Texte“ ist bis Ticket 25 ausgeblendet (Q38, Q40).
  - Prüfung: standard · Komponententest der Leiste · manual
  - Beleg: test · SettingsTemplates.test.ts: tablist, Pfeiltasten, KeepAlive hält die Auswahl · 7d8ee0892
- [x] Anker `variable-<id>` je Katalogeintrag, erreichbar über `page.open('workflow-templates','variable-<id>')`; Tafel Einstieg → Ort neben `templateEntries` in `src/shared/workflow/templates.ts` mit Test; Beispielwerte je Variable am ersten Ort ihrer `uses` aufgelöst (Q40).
  - Prüfung: standard · Komponententest · manual
  - Beleg: test · template-uses.test.ts, SettingsTemplates.test.ts (variable-branch), template-variables-view.node.test.ts · 7d8ee0892

## Comments
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q27 in der Spec: der Einrichtungstext des Issue-Trackers (39) verweist auf den Variablenkatalog erst zusammen mit dem Reiter „Variablen“ aus diesem Ticket, mit einer Erhöhung der Vorlagenversion; der Text ändert sich also mit 38. Entscheidungen Q23 (Verweise aus „Aufruf“ auf Vorlagen › Variablen) betreffen diesen Reiter als Ziel.
- 2026-12-22 (Abnahme Clickdummy, Orchestrator): Clickdummy 37 abgenommen (Q33); Bau jetzt, zusammen mit 25 (Q38). Kriterium „unbekannt als Wort“ gilt nach Q35 nur für Namen, die das Verzeichnis nicht kennt; „gilt hier nicht“ für bekannte, hier ungültige Variablen; neue Kriterien oben ergänzt.
- 2026-12-22 (Umsetzung, Writer): Gebaut nach dem Clickdummy 37. Reiterleiste in `SettingsTemplates.vue` (`.segmented`, `role="tablist"`, Pfeiltasten, `KeepAlive`); „Prompt-Texte“ ausgeblendet, bis Ticket 25 seinen Inhalt in `src/renderer/src/components/settings/settings-templates-panels.ts` (`PROMPT_TEXTS_PANEL`) einträgt. Katalog `TemplateVariableCatalog.vue`, Liste unter dem Prompt `TemplatePromptVariables.vue` in `ConfigTemplatesTab.vue` (bekannt, „gilt hier nicht“ mit Verweis nach Q35, „Baustein“, „unbekannt“ rot). Logik in `src/renderer/src/workflow/template-variables-view.ts`, Reiter und Anker in `templates-tabs.ts`; Tafel `USE_OF_ENTRY`/`usesOfEntries` in `src/shared/workflow/templates.ts`. Beispielwerte: neuer Vertrag `templateVariables.example` (`reads: true`: Umgebung, Datum, Branch und Basis bzw. Worktree), dazu gewähltes Ticket, Feature, Epic, Konfiguration, Sprache und Standard-Anbieter aus den Stores; je Variable am ersten Ort ihrer `uses` aufgelöst, ergibt er dort nichts, am nächsten (so zeigt `beschreibung` die des Epics statt „leer“). Sprung: `page.open('workflow-templates','variable-<id>')` setzt im Store der Seite Reiter „Variablen“ und leert den Filter, bevor der Abschnitt lädt; der Verweis unter dem Prompt geht denselben Weg. Q27: Einrichtungstext `issue-tracker` verweist auf den Katalog, Fassung 4; die Aufzeichnungen unter `fixtures/prompts/setup-templates` ändern sich dadurch nicht (sie enthalten nur `init-session`). `npm run check:fast -- d62fa1f30` grün (1842 Dateien, 17232 Tests bestanden, 46 übersprungen), `npm run quality:change -- --base d62fa1f30` ohne Befund. Offen: Live-Prüfung bei 1280 und 1030 px.
- 2026-12-22 (Einbindung 25, Writer): Die Reiterleiste zeigt jetzt fest Vorlagen · Prompt-Texte · Variablen (`TEMPLATES_TABS` statt `templatesTabs(prompts)`). `settings-templates-panels.ts` ist entfernt, denn ESLint verbietet `vue` in reinen Modulen unter `components/`. Der gewählte Reiter steht direkt in `page.templatesTab`. Komponententest und `template-variables-view.node.test.ts` sind angepasst. Live geprüft bei 1280 und 1030 px, alle drei Reiter, ohne Überlauf. Der Reiter „Variablen“ zeigt im Kopf „Dieser Ordner · <Umgebung>“, das Bild des Clickdummys hat dort keine Geltung. Ohne Ticket und Repository stehen die Hinweise „Kein Ticket gewählt“ und „Kein Git-Repository“ da, und die Beispiele sind leer. Bilder: `.scratch/cli-aufrufe/prototype/prompttexte/shots/live-variables-{1280,1030}.png`, `live-templates-{1280,1030}.png`. `npm run check:fast -- be431eb9e` grün, `npm run quality:change -- --base be431eb9e` ohne Befund.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in e490da4c9, a95fae738, 159213245, 80ed6c167, 9cc9ea371, 6ef924e95, 960833f46, 15af7a253, f0e9348c6. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 6 von 7; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: eine neue Variable erscheint ohne Änderung der Oberfläche (TemplateVariableCatalog.test.ts); der Abgleich mit Clickdummy 37 steht aus (Kopf „Dieser Ordner · <Umgebung>“ fehlt dort).
  - Von Hand prüfen: Katalog neben Clickdummy 37; Sprung aus „Aufruf“ (Q23) in den Katalog.
