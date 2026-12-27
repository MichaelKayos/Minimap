---
stage: verify
---

# 74: Alte E2E-Tickets gegen ADR 0022 prüfen

**What to build:** testing/84 bis testing/99 sind gegen die Suite nach Jobs (ADR 0022) geprüft: Was erledigt ist, ist geschlossen, was bleibt, ist auf die heutigen Dateien unter `tests/e2e/jobs/` umgeschrieben.

**Type:** review

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 3. Die Tickets verweisen auf `tests/e2e/minimap.e2e.mjs` und Zeilennummern, die es seit testing/41 bis 55 nicht mehr gibt; testing/99 zielt auf etwa 46 Fälle, die Suite hat 172.

## Abnahmekriterien

- [x] Für jedes Ticket von 84 bis 99 steht unter `## Comments`, was davon durch testing/41 bis 55 erledigt ist und was bleibt.
  - Prüfung: review · Stichprobe dreier Tickets gegen die Zuordnungstabellen der Job-Tickets · manual
- [x] Erledigte Tickets sind dem Nutzer zum Schließen vorgelegt; offene nennen Dateien unter `tests/e2e/jobs/` statt alter Zeilen.
  - Prüfung: critical · Nutzer bestätigt · manual
- [x] Ob testing/99 (Smoke-Satz von etwa 46 Fällen) noch gilt oder ADR 0022 widerspricht, entscheidet der Nutzer; die Entscheidung steht in testing/99.
  - Prüfung: critical · Nutzer bestätigt · manual

## Comments

- 2026-12-18, Entscheidung des Nutzers: Nur Analyse und Umschreiben; schließen und über testing/99 entscheiden tut der Nutzer.

- 2026-12-18, Ergebnis der Prüfung: Je ein Eintrag steht unter `## Comments` von testing/84 bis 99. Alle `**Status:**`-Zeilen und Abnahmekriterien sind unverändert; geschlossen habe ich nichts, über testing/99 entscheide ich nicht. Die Zuordnungstabellen von testing/41 bis 55 nennen Zeilennummern und Pfade, die sich verschoben haben (Beispiele: `stores/editing.test.ts` heißt jetzt `editing.node.test.ts`, `FilePreview.test.ts:321` ist nicht mehr „aktive Hälfte“, `src/main/auto-save.ts` und `src/main/workflow/preferences.ts` sind seit app-rahmen/50 weg). Ich habe darum nach Dateinamen und Titel der Fälle geprüft, nicht nach Zeile; Journeys habe ich über ihre Schrittlisten gelesen. Die Verweise auf „Ticket 56“ in 84 bis 98 meinen das alte Kürzen im Smoke-Satz; testing/56 ist heute Job 13.

  | Ticket | Erledigt | Rest | Empfehlung |
  | --- | --- | --- | --- |
  | 84 | 13 von 14 Fällen weg, Unit-Tests vorhanden | 2206 ist heute Journey in `08-…/worktree-im-blick.e2e.mjs`; `showGitBranch` ohne Unit-Test (optional) | schließen |
  | 85 | alle Kriterien; 4398 als Journey in `04-…/datei-aendern-und-speichern.e2e.mjs` | keiner | schließen |
  | 86 | Komponententests, Fälle weg oder als Journey | Verluste laut testing/46: Nummernspalte und Schreibmarke im Layout; `dateien/22` gegenstandslos | schließen (Nutzer nimmt Verluste hin) |
  | 87 | alle Unit-Kriterien; 816 und 5403 als Journeys | echtes `dialog:modal` im Dokument (hingenommen) | schließen |
  | 88 | Komponententests, 676/6486/6516/6543/6577 weg | `.empty-raster`-Text nur `not.toBe('')` | umschreiben (ein Test), dann schließen |
  | 89 | Unit-Tests (zwei Module durch app-rahmen/50 ersetzt) | keiner | schließen |
  | 90 | alle Komponententests, 1015 als Journeys und Eigenschaft | Esc in Sunset-/EditFeatureDialog nur im geteilten `WorkflowDialog.test.ts` | schließen (Nutzer kann je Dialog einen Esc-Test verlangen) |
  | 91 | Dialog- und Tab-Tests, „Weiter“ (`NewSessionCard.test.ts`), E2E als Journeys | Kartentext „Session startet …“ nicht mehr im Katalog; Fokus nach Rückfrage ungeprüft | umschreiben |
  | 92 | alle Unit-Kriterien; Beenden, Fortsetzen, Felder als Journeys | `sessions/41` beim Nutzer; Verlust: ⋯-Menü-Kürzel, englische Ansichtsnamen | schließen nach Entscheidung zu `sessions/41` |
  | 93 | Kachel, Kopfzeile, Subagents, Listen; Filter-Tasten und Markdown als Journey | 913 Pfeiltasten im Raster nur mit Stub-Kachel; `SessionSwitcher.vue` gibt es nicht mehr | umschreiben (Rest 913) |
  | 94 | Dialog- und Teiler-Tests; E2E-Fälle als Journeys | `sessions/39` (Ziehen einer ausgegrauten Karte) beim Nutzer | schließen |
  | 95 | alle Unit-Tests; Fälle als Journeys oder Eigenschaften | `showNotice` (`window-notice.ts`) ohne eigenen Test (optional) | schließen |
  | 96 | `StartPage`-, `App`-, `i18n`-Tests; Fälle als Journeys | Stufe `englisch` existiert wieder (anders als im Ticket abgehakt) | schließen, Hinweis an den Nutzer |
  | 97 | alle Kriterien; 6909 als Journey | keiner | schließen |
  | 98 | alle Pflichtkriterien; 3294 als Journey | keiner | schließen |
  | 99 | – (Entscheidungsvorlage im Ticket) | Zielgröße etwa 46 gegen 172 Fälle; Plattform, Last, `englisch`, Jobs 13 bis 17 | Entscheidung Nutzer |

  Zum Schließen vorgelegt (Kriterium 2): 84, 85, 86, 87, 89, 90, 92, 94, 95, 96, 97, 98. Umzuschreiben: 88, 91, 93. Offen beim Nutzer: 99 sowie `sessions/39`, `sessions/41`, `dateien/22`, `workflow-board/45` (alle needs-triage, nicht angefasst).
- 2026-12-18, abgehakt: Kriterien 1, 2 von 3. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: Empfehlungen umsetzen (schließen, 42/44/46 auf ihren Rest umschreiben, 40 mit den Verlusten schließen, 45 bis sessions/41 offen); testarchitektur/50 (früher 99) wird nicht umgesetzt, ADR 0022 gilt.
- 2026-12-18, alle Kriterien erfüllt (die Entscheidungen des Nutzers sind in den alten Tickets umgesetzt, Merge 15da5eb4a), in die Prüfspalte.
