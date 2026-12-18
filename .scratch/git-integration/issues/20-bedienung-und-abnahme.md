---
stage: verify
---

# 20: Bedienung und unabhängige Abnahme der Git-Leiste

**What to build:** Referenz aus PR #56 und genehmigte Änderungen D23–D36 vergleichen, Handbuch und Entscheidungen abgleichen. Technische Abnahme, Bedienvergleich und Freigabe zur Veröffentlichung getrennt bewerten.

**Type:** task

**Blocked by:** 14, 15, 16, 19

**Status:** claimed

## Abnahmekriterien

- [x] Die unabhängige Prüfung formuliert ihre Sollfälle vor Einsicht in die Änderungen. Abweichungen sind nachvollziehbar.
- [x] Die fünf Ausgangsansichten sind in Deutsch und Englisch mit beiden Fenstergrößen, schmaler Leiste und beiden Systemeinstellungen für das Farbschema geprüft.
- [x] Tastatur, Maus, Fokus, Scrollstand und Fehler sowie weitere Zustandswechsel sind geprüft und Grenzen ausgewiesen.
- [x] README, PRODUCT, Git-Spezifikationen, ADRs und beide Sprachkataloge beschreiben die aktuellen Bedienwege.
- [x] Browser, Electron, Git und Qualitätsprüfungen sind auf einem festgehaltenen Quellstand ausgewertet. Fehlende Plattform- und CI-Nachweise sind ausdrücklich benannt.
- [x] Git verwendet die rechte Seitenleiste einschließlich Breite und Schublade. Beim Wechsel bleiben angedockte Terminals und die Auswahl der Studio-Rückmeldungen erhalten.

## Comments

Die Freigabe zur öffentlichen Auslieferung umfasst zusätzliche Nachweise und ist nicht Teil dieser technischen Abnahme.

15.12.2026 · Während des ersten Gesamtlaufs kam die Vorgabe hinzu, Git im gemeinsamen rechten Seitenbereich zu zeigen. Der noch auf einen eigenen Größenregler ausgelegte Test schlug in `npm run check` fehl. Nach dem Befund wurde der überholte Vitest-Lauf vorzeitig beendet und die Prüfung auf der neuen Basis wiederholt.

```text
FAIL |dom| tests/unit/renderer/src/components/frame/SidebarResizer.test.ts
AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
```

Der neue Test bedient den gemeinsamen Regler. Beim ersten fokussierten Durchgang für den Dokumentfokus fehlte ein aktives Feld. Nach Aufbau eines Felds bestanden die neun Fälle der Datei.

```text
tests/unit/renderer/src/stores/git-bar.test.ts(133,15): error TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string'.
AssertionError: expected true to be false
```

15.12.2026 · Die unabhängigen Nachprüfungen sind abgeschlossen. 168 Browserfälle und 265 Electron-Fälle bestanden. Zur Prüfung vorgelegt.

Weitere Prüfläufe von Welle 4, siehe [Abnahmebericht](../specs/welle-4.md). Der erste Gesamtlauf während des Umbaus der rechten Leiste wurde nach dem Fehler des alten Breitentests beendet. Der nächste scheiterte am Umfang der Studio-Testdatei. Der Andockfall steht jetzt beim Git-Bereich. Ein weiterer Lauf zeigte den fehlgeschlagenen Einzel-Push bei einer fremden Lösch-Refspec. Während des Laufs wurde der Einzelfall ergänzt. Nach Korrektur von Zielregel und Testadapter bestanden die beiden Dateien mit 20 Fällen. Im folgenden Gesamtlauf bestanden alle Tests, aber das Template des Umgebungsrahmens überschritt die Komplexitätsgrenze. Die Zuständigkeit liegt nun beim gemeinsamen rechten Bereich.

```text
npm run check → npm test
FAIL tests/unit/renderer/src/components/frame/SidebarResizer.test.ts
AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
npm run check → npm run lint
tests/unit/renderer/src/stores/studio-notes.test.ts 480:1
File has too many lines (454). Maximum allowed is 450  max-lines
npm run check → npm test
FAIL tests/unit/main/app/git-commit-protection.test.ts
AssertionError: expected { ok: false, reason: 'failed' } to deeply equal { ok: true }
FAIL tests/unit/shared/git/panel-policy.test.ts
AssertionError: expected undefined to deeply equal { remote: 'origin', target: 'main' }
Tests 2 failed | 13430 passed | 40 skipped (13472)
npm run check → npm run quality → fallow health
src/renderer/src/components/frame/EnvironmentView.vue:216 <template>
1 Funktionen über einer Schwelle, Deckel 0
```

Der vorgezogene Änderungsvergleich mit alter Abdeckung meldete für `panel-delete.ts` 21 cyclomatic und 19 cognitive, später für `git-commit.ts` 17 cognitive. Beide Funktionen wurden aufgeteilt. Abschluss auf `3fa55f658` mit `npm run check` und `npm run quality:change -- --base b937ce161` bestanden. Die Kriterien liegen zur Abnahme vor.
