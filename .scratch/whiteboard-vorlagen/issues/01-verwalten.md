---
stage: verify
---

# 01: Vorlagen verwalten

**What to build:** Ein Board als Vorlage sichern, die Vorlage bearbeiten, umbenennen oder entfernen.

**Type:** task

**Blocked by:** whiteboards/03, whiteboard-canvas/02

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 1–3, 8.

## Abnahmekriterien

- [x] „Als Vorlage sichern“ speichert direkt das Layout. Laufende Sessions, persönliche Ausgaben und Freigaben werden nicht übernommen.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „behält zulässige Bezüge und macht Sessions“ · 82c2cbaa8
  - Beleg: test · `unit/shared/whiteboards/references.test.ts` › „lässt persönliche Ausgaben, Freigaben und Regeln“ · 82c2cbaa8
- [x] Nach einem Git-Abgleich sieht ein zweites Profil die Projektvorlagen. Persönliche Vorlagen bleiben lokal.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „teilt die Projektvorlage mit einem zweiten Profil“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „bleiben im Profil und gelangen nicht ins Projekt“ · 82c2cbaa8
- [x] Änderungen an der Vorlage verändern weder Quelle noch bestehende Boards.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „Änderungen an der Vorlage lassen Quelle und bestehende Boards unberührt“ · 82c2cbaa8
- [x] Entfernen verlangt Bestätigung und lässt sich abbrechen.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTemplates.test.ts` › „entfernt eine Vorlage erst nach Bestätigung“ · 82c2cbaa8
- [x] Zulässige Verweise bleiben beim Speichern erhalten. Für nicht auflösbare Verweise zeigt die Vorschau neutrale Platzhalter. Private Dateien und Profilpfade bleiben im Ursprung.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „zeigt vorher genau das, was die Datei danach enthält“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTemplates.test.ts` › „zeigt vor dem Sichern das Layout mit Platzhaltern“ · 82c2cbaa8
  - Beleg: manuell · Dialog mit Vorschau und neutralem Verweis (Live-App, 25.12.2026)

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Unabhängige Layouts je Speicherbereich.

18.12.2026 · Gebaut in Welle 5 des Umsetzungslaufs (`feature/whiteboards`), Commits 042d06c71,bae5a56e4,4e4d81716,ad31023c6,ab5bf423c. Prüfung am Ende.

25.12.2026 · Der Teil „ausführbare Regeln“ des ersten Kriteriums steht jetzt in [03](03-arbeitsablauf.md), das Abläufe an Vorlagen einführt (Entscheidung des Nutzers).

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Ein Board mit Verweisen als Vorlage sichern und die Vorschau vergleichen.
