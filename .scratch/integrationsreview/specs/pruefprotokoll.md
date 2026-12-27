# Prüfprotokoll · 13. Dezember 2026

**Erstes Gesamturteil für diese Zusammenführung.** [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) offen, Branch feature/native-agent-sessions. Geprüfter Kopf [228513c5b5113442f498feb18c78142d4f1644c6](https://github.com/MichaelKayos/Minimap/tree/228513c5b5113442f498feb18c78142d4f1644c6/). Ziel main `abb81a62a7d3563d9e97d9415859f3e27e331cb3`. Gemeinsamer Vorfahr `dad4fadd87841e181a3f1f4ac052b65191e7e438`. Der bereitgestellte saubere Arbeitsbaum war auf main, die separate PR-Kopie zunächst auf `529be81fbd8d302d671b8f49c2fabfc35afd8689`. Daraus entstand per git archive die isolierte Windows-Testkopie. Der neue Kopf ergänzt ausschließlich drei Dateien unter .claude/skills/integration-review, 169 Zeilen. Laufzeit, Tests und Abhängigkeiten sind identisch. Keine Erprobung eines hypothetischen Merge-Builds.

## Eingänge und Änderungen

git ls-remote und GitHub-Metadaten gegen die lokalen Objekte geprüft. git merge-base --is-ancestor ergab je Zeile 0. Ein geschlossener Einzel-PR bedeutet hier keinen fehlenden Code.

| PR | geprüfter Eingang | GitHub | Gegenstand |
|---|---|---|---|
| 34 | 5f396f7f276747f243e0fc0381d935721eff3bed | offen | letzter im PR benannter Chatstand vor Integration der übrigen Funktionen |
| 36 | a787205b586fb0fbff1eb8ed8fa5bf31def26f09 | geschlossen | Studio |
| 41 | ce47649ba229510bd6057fd303af2db059b98f3e | geschlossen | Anbieter |
| 42 | 63d0ef5ab4245161a2e1308038c6407b58a551d4 | in Chatbranch gemergt | Markdown |
| 45 | c7e7e4bcddd8dc2375295a395d29ceebeef9c1e8 | geschlossen | BPMN |
| 55 | abb9b3ec6b412c4fc6dda1e4565536167d3283fc | geschlossen | Autopilot |

GitHub-Abfrage über alle sechs PRs ergab keine Review-Threads und keine formellen Reviews. Die zwei Diskussionsbeiträge in [36](https://github.com/MichaelKayos/Minimap/pull/36) verlangen einen Browser-Host und getrennte Hoheit über Chatbelege und Studiojournal. Keine externe Abnahme daraus ableiten.

- Vollständiger Dateivergleich, maschineller Durchlauf des Textdiffs und Auswertung der Historie mit git diff, git log, git show --cc und git diff --check. Manuelle Tiefenprüfung nach Risiko, keine Behauptung einer Zeilenprüfung aller Dateien. Gegen Merge-Basis 1.118 Commits, 2.177 Dateien, +175.717/−3.062, davon 1.662 neu, 513 geändert und zwei umbenannt. 319 Main-, 574 Renderer- und 268 Shared-Dateien, 605 Testdateien, 290 unter .scratch. Konfliktmarker in absichtlich beschädigten Studio-Fixtures broken und edge.
- Direkter Vergleich mit aktuellem main 2.190 Dateien +175.867/−3.259. Die 14 nur auf main vorhandenen Commits umfassen die Entfernung des Files-Suchfeldes. Überschneidungen in SidePanel.vue, SidePanel.test.ts, beiden files.ts-Katalogen und issue-tracker.md. Bei Integration /, Ctrl/Cmd+P, Ctrl/Cmd+K, Markdown-Link, Tastatursprung und Vorrang von resolved erneut prüfen. Screenshots zeigen den PR.
- Integrationsfolge entlang des ersten Elternteils. 76d49b506 Anbieter, 57ac97bae main, 46bccba28 Workflows, 319458933 Reservierungen, d24379f94 Studio, aebd9bda4 Studio-Schreibprüfung und spätes Gastfenster, 0c95e6077 SQLite-Test, 02b7b0fa7 Markdown, 27e080ffe Oxc, bb10af24d und e8f963b81 Kürzel, 7894adb4e Autopilot, de771c237 Herkunft, 529be81fb Planung. Die vier letzten großen Feature-Merges zeigen 41/19/41/61 gemeinsam bearbeitete Pfade im kombinierten Diff. Diese Zahlen sind keine Konfliktzählung.

## Prüfrollen und Quellen

Die erste Runde trennte Standards und Lebenszyklus (H/I/J), Spezifikation und Studio/Dokumente (C/E/F/M) sowie Automatisierung (G/I/J). Zwei unabhängige Impeccable-Prüfungen bewerteten Bilder bzw. Browser und Detektor (B/M). Die Leitung übernahm Produkt, Onboarding, Entwicklervergleich, Messungen und Testlage (A/D/K/L/N), die zweite Runde die 16 Übergänge, eine abschließende unabhängige Gegenprüfung die strittigen Ursachen. 22 logische Kerne und rund 43 GiB frei vor Beginn. Maximal drei gleichzeitige Fachprüfer, ein Worker je Electron-Lauf, zwei je Browser-Suite. Messungen unter Last sind keine Referenzwerte.

Grundlagen waren AGENTS, PRODUCT, DESIGN, README, GLOSSARY, Architektur und ADRs 0014/15/18 sowie die thematischen 0019–0021. Herangezogen wurden Spezifikationen, Versuche, Entscheidungstabellen, Abnahmen und Kommentare, insbesondere [Anbietermatrix](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-providers/specs/kompatibilitaet.md), [Studiospikes](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/research/README.md), [Markdown-Rundgang](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/dateien/specs/markdown-experience-review.md), [always-on-agents/16](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/always-on-agents/issues/16-befunde-der-review.md) und [native-agent-sessions/36](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/native-agent-sessions/issues/36-abgleich.md). Die Links auf frühere Tickets verwenden den geprüften GitHub-Stand, weil sie im bereitgestellten main teilweise fehlen.

## Kontrollierte Reproduktion

Windows x64, Node 24.20.0. npm run build:e2e in temporärer Archivkopie mit vorhandenen Abhängigkeiten. Vite auf Loopback, Playwright tests/web/playwright.config.mjs, getrennte Chromium- und WebKit-Läufe. Electron über tests/e2e/run.mjs --stage=fake sowie --stage=real mit Filter auf View-Adapter und Ankerkorpus, lokaler Ersatz-CLI, frischen Profilen und Nordlicht bzw. Polarstern. Nur Testtransporte und temporäre Daten, keine echten Tickets gestartet, keine Abos oder Benutzerkonfiguration eingesetzt. [Ergebnisse und CI](testabdeckung.md), [Messungen](performance.md), [Bilder](design-und-ux.md).

Fünf diagnostische Vitest-Proben in temporären Kopien der jeweiligen Testgerüste. Ausführung per vitest run ir34.test.ts -t IR34 --maxWorkers 2. Die fünf Beobachtungen liefen durch. Die 92 per Namensfilter abgewählten Fälle sind kein Produktergebnis. Die Proben protokollieren Istwerte, grün bedeutet hier ausdrücklich keine erfüllte Sollbedingung.

| Probe | Ausgangspunkt unter tests/unit | Variation | protokollierte Beobachtung |
|---|---|---|---|
| A · IR-01 | main/workflows/monitor/actors.test.ts | Ein command mit Ziel build. Shell zählt Aufrufe, wartet auf gemeinsames Promise. Nach erstem Aufruf stop, reconcile failed und restart jeweils mit aktueller Sequenz. 300 ms vor Freigabe lesen. | Stopp und Abgleich akzeptiert, neue Lauf-ID, **parallel 2**. Kein echtes Kommando ausgeführt. |
| B · IR-02 | main/sessions/native-lifecycle.test.ts | Nach send das update des Speichers scheitern lassen, text-delta „Probe“ Folge 3, completed 4, dispose, Speicher wieder verfügbar, neues Register. | **vorher completed, danach unknown**, Text fehlt in der geladenen Historie. Kein Beleg für Verlust beim Anbieter. |
| C · IR-03 | main/autopilot/start-ticket.test.ts | create liefert neuen Baum mit alter Bug-Fassung, ticket.copied false, Hauptordner enthält Aufgabenfassung. | Ein CLI-Ersatzaufruf mit „Setze … test-first um“, Session-ID vorhanden. Die tatsächliche Ausführung eines falschen Auftrags wurde nicht getestet. |
| D · IR-04 | renderer/src/stores/browser-tabs.test.ts | follow, openTab(dev), setDraft, closeTab des eigenen Tabs. | Letzter persistierter Stand **tabs [], active 0, draft null**. Kein Nachweis einer falsch geschriebenen Notizdatei. |
| E · IR-08 | main/app/provider-registry.test.ts | app mit Status ok, registeredChat mit immer erlaubender Richtlinie, registriertes Claude-Terminal mit handoff true. | Ziel im Register, **allows false**. Produktionsverdrahtung statisch verfolgt. Kein echter CLI-Versand. |

Offene Punkte und Entscheidung stehen in der [Freigabeprüfung](release-readiness.md). Keine Anwendungskorrekturen, keine Änderungen bestehender Tickets oder Branches.
