---
stage: verify
---

# 29: Skill aus einer veröffentlichten Fassung erzeugen

**What to build:** Eine reine Funktion macht aus einer veröffentlichten Workflow-Fassung einen Workflow-Skill (`SKILL.md` und `references/*.md`) nach der Abbildung in S9, anbieterneutral und ohne Skripte.

**Type:** task

**Status:** ready-for-agent

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S2, S3, S5–S11, S20 · Einstieg `src/shared/workflows/skill/`, aufgebaut auf `portable()` und `requirements()` in `src/shared/workflows/portable.ts`

## Abnahmekriterien

- [x] Die Funktion nimmt nur eine veröffentlichte Fassung an; ein Entwurf ergibt einen Grund aus geschlossener Menge (`draft`), keinen Skill.
  - Prüfung: standard · Entwurf wird mit `draft` abgelehnt · manual
- [x] Die Frontmatter enthält nur `name`, `description` und `metadata` mit `minimap-workflow`, `minimap-version` und `minimap-fingerprint`; der Fingerabdruck ist über den erzeugten Inhalt ohne sich selbst stabil.
  - Prüfung: review · gleiche Fassung ergibt Byte für Byte gleiche Ausgabe; nie `allowed-tools`, `hooks` oder Befehlseinschübe · manual
- [x] Der Name folgt dem Standard (`a-z0-9-`, höchstens 64, kein `-` am Rand oder doppelt) und wird aus dem Workflow-Namen abgeleitet; ein übergebener gemerkter Name für dieselbe ID hat Vorrang.
  - Prüfung: standard · Grenzfälle mit Umlauten, Leerzeichen und nur Sonderzeichen · manual
- [x] Jedes Element wird nach der Tabelle in S9 abgebildet: Schritte, „Halte an und frage“, Entscheidungen mit Bedingungen, parallele Schritte, „Fertig, wenn“, Grenzen, „Wenn du abbrichst“, „Wenn es scheitert“, Verweise auf Skills mit Pfad.
  - Prüfung: review · Fixture je Elementart unter `fixtures/workflows/` mit erwarteter Ausgabe; Texte des Nutzers erscheinen escaped als Daten · manual
- [x] Auch `wait`, `timeout`, `retries`, `taskList`, `dependsOn`, `maxParallel`, Bahnen mit `suggestedAgentId`, `agentId` und Flüsse zurück werden nach S9 abgebildet; `model` und `effort` fallen weg und ergeben einen Hinweis, Agentenadressen erscheinen nur als Rolle.
  - Prüfung: review · Fixture je Element, Schleife mit und ohne Grenze · manual
- [x] Eingebettete Teilprozesse stehen im Skill; ein `call` ergibt einen Verweis auf den Skill des aufgerufenen Workflows.
  - Prüfung: standard · Fixture mit Teilprozess und Aufruf · manual
- [x] Lange Prompts landen unter `references/<aufgabe>.md`, eine Ebene tief; `SKILL.md` beginnt mit Zweck, Eingaben und Schritten.
  - Prüfung: standard · Prompt über der Grenze wandert in eine Referenzdatei, die `SKILL.md` verlinkt · manual
- [x] Gerüsttexte kommen aus dem Katalog in der übergebenen Sprache (de, en); Prompts bleiben wie geschrieben. Geheimnisse und HTTP-Ziele erscheinen nur beim Namen.
  - Prüfung: review · beide Sprachen; kein Geheimniswert in der Ausgabe · manual
- [x] Der Text nennt keine Werkzeugnamen nur eines Anbieters; die Ausgabe ist für alle Ziele gleich, außer `disable-model-invocation: true` im Ziel `claude` bei Workflows mit Wirkung.
  - Prüfung: standard · Workflow mit Git-Aufgabe und einer ohne Wirkung · manual

## Comments

20.12.2026 · Gebaut in Welle 1 (`52c00814c`, `f66e0cdac`), Prüfung am Ende. Grenzen laut Schreiber: Werte, die `portable()` weglässt (Feldvorgaben, `timeoutMs`), erscheinen nicht; Rechte und Isolation nur, wenn ausdrücklich gesetzt; `$ARGUMENTS`/`$1` in Nutzertext ersetzt Claude Code womöglich.

20.12.2026 · Entscheidungen S21 (Schleife: immer Hinweis „Grenze setzen“, Fall „mit Grenze“ entfällt) und S22 (Optionen: annehmen, ablehnen, überarbeiten, Felder) im Plan. Gerüsttexte des Skills kommen bewusst aus dem Katalog (S10), als Ausnahme zur Regel, dass an Agenten gesendeter Text nicht aus dem Katalog stammt (`.scratch/app-rahmen/specs/i18n.md` Abschnitt 3).

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Prüfung am Ende (Reviews Spec, Integration, Standards; Feinschliff). Nachgebessert: „Fertig, wenn“ verlangt nur Schritte des Hauptwegs, Zweige stehen als „falls ausgeführt“, Schritte nur bei Fehler oder Abbruch fehlen (`a774f4987`, `5438f227b`; Plan S9 ergänzt). Der Frontmatter-Leser bleibt bewusst ohne `yaml` (Kommentar in `frontmatter.ts`). Beleg: `tests/unit/shared/workflows/skill/` (194 Tests), Fixtures unter `fixtures/workflows/skill/`. Offen (P2): das Fixture `projekt-aufsetzen` weicht von der ausgelieferten Vorlage ab; Hinweise nennen Knoten- und Workflow-IDs statt Namen. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: YAML-Werte mit Anführungszeichen einfach gequotet (F15), Vorlage `projekt-aufsetzen` und Fixture gleich (Drift-Test), Platzhalter-Befehle als Hinweis „Platzhalter ersetzen“ statt Formfehler (S17 zählt die Formfehler abschließend). Folge: englische Skills älterer Builds dieses PRs gelten als veraltet. Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
