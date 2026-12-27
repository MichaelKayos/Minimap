---
stage: verify
---

# 34: Vorlage „Projekt aufsetzen“

**What to build:** Die Bibliothek bekommt die eingebaute Vorlage „Projekt aufsetzen“ für ein frisch geklontes Projekt: Abhängigkeiten installieren, Umgebung prüfen, erster Build und Test, Konventionen lesen, offene Fragen an den Nutzer.

**Type:** task

**Status:** ready-for-agent

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S14 (a) · Einstieg `libraryTemplates` in `src/renderer/src/workflows/library.ts`, Texte im Katalog

## Abnahmekriterien

- [x] Die Vorlage erscheint neben den vorhandenen Vorlagen in beiden Sprachen und ergibt einen gültigen Entwurf ohne Befunde der Modellprüfung.
  - Prüfung: standard · Entwurf aus der Vorlage besteht die Prüfung · studio
- [x] Sie enthält eine menschliche Aufgabe für offene Fragen und Abschlussregeln, die ein Agent ohne Minimap prüfen kann (Befehl erfolgreich, Datei vorhanden); sie nennt keine projektbezogenen Befehle, sondern Platzhalter, die der Nutzer füllt.
  - Prüfung: review · Inhalt gegen S14 vergleichen · manual

## Comments

20.12.2026 · Gebaut in Welle 1 (`62a59cfbd`, `c50d29c94`), Prüfung am Ende. Abschlussregel „Datei vorhanden“ nicht verwendet: `artifact` passt im Modell nur zu einer Dienstaufgabe, die eine Datei schreibt.

20.12.2026 · Entscheidung S23 im Plan: Dienstaufgaben mit `<Platzhalter>`-Befehlen und Abschluss „Befehlsresultat“.

20.12.2026 · Manuelle Prüfung nach workflows/29 und 32 (Person, nicht Abnahmekriterium): die Vorlage veröffentlichen, als Skill speichern und ihm in einem frischen Klon mit einem Agenten ohne Minimap folgen.

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Prüfung am Ende (Reviews). Beleg: `library.node.test.ts` (befundfreie Vorlagen, Platzhalterbefehle). „Datei vorhanden“ entfällt nach S23. Offen (P2): Platzhalter wie `<Installationsbefehl>` lassen sich unverändert veröffentlichen. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: Fixture `projekt-aufsetzen` ist jetzt genau die ausgelieferte Vorlage (Drift-Test `template-fixture.node.test.ts`); Platzhalter bleiben veröffentlichbar und erscheinen als Hinweis. Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
