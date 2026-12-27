---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 86: Einstellungen: Anbieter sofort gespeichert, zwei Unterpunkte

**What to build:** Die Gruppe Anbieter hat zwei Unterpunkte: „Vorgaben“ (Standard-Anbieter für alle Ordner und für diesen, Letzte Auswahl merken, Tastenkürzel, Installationen, Regeln mit „Dieser Ordner“) und „Verbindungen und Diagnose“ (Anmeldung, CLI-Status, Programmpfad, Chat-Verbindungen, Diagnose). Der Knopf „Speichern“ entfällt: Jede Änderung gilt kurz danach über den Entwurf (`use-provider-draft.ts`). Wer eine Installation abschaltet, wird direkt unter ihrer Zeile gefragt („<Name> abschalten? Laufende Sessions bleiben offen.“), Fokus auf „Abbrechen“, die Zeile sagt bis dahin „Wartet“.

**Type:** task

**Blocked by:** 84

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 4, 8, 9, 16. Entwürfe: `AbschnittAnbieter.vue`, `AbschnittVerbindungen.vue`. Ersetzt `SettingsProviders.vue` und den Speichern-Knopf; Hinweissätze unter Programmpfad und Prüfungen entfallen in den Komponenten (im Clickdummy per CSS ausgeblendet).

**Gemeinsame Dateien gehören 84:** Register, Filterindex, gemeinsames CSS und Katalog der Seite nur ergänzen, nicht umbauen; die eigene Abschnittskomponente als neue Datei, in der Zuordnung nur die eigene Zeile tauschen. Löscht `SettingsProviders.vue` und den Speichern-Weg des Entwurfs, sobald nichts mehr sie nutzt.

## Abnahmekriterien

- [x] Vorgaben ohne Knopf „Speichern“: eine Änderung schreibt nach der Frist, beim Verlassen sofort; ein neu geladener Entwurf löst kein Schreiben aus (Unit-Test)
- [x] Abschalten einer Installation: Rückfrage direkt unter ihrer Zeile mit ihrem Namen, Fokus auf „Abbrechen“; Abbrechen lädt den gespeicherten Stand, Bestätigen schreibt; Esc bricht ab; bis dahin „Wartet“ (Unit-Test)
- [x] „Standard-Anbieter“ zweimal mit „Alle Ordner“ und „Dieser Ordner“ an der Zeile; „Tastenkürzel“ und „Installationen“ mit „Alle Ordner“, „Regeln“ mit „Dieser Ordner“ an der Unterüberschrift (Unit-Test)
- [x] „Verbindungen und Diagnose“ zeigt Anmeldung, CLI-Status, Programmpfad, Chat-Verbindungen und Diagnose ohne erklärende Sätze (Unit-Test)
- [x] Texte aus dem Katalog de und en; kein Text unter 12 px
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 2, Prüfung am Ende. Commits 73e942032, 7b5491655, 438a9520d, 96dd6a650, 0dbf19a1b, a05bbb94f (Merge 0e07520ef). Abweichungen: Verlassen bei offener Rückfrage schreibt nichts; bei zwei abgeschalteten Installationen nennt die Rückfrage die erste, Bestätigen schaltet beide ab; Beschreibung unter den Vorgaben als Hinweissatz entfallen.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: nichts außer Sichtprüfung der Seite.
