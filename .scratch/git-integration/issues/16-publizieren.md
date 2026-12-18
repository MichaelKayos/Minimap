---
stage: verify
---

# 16: Commit & Push und Force Push wieder anbieten

**What to build:** Ein Klick für zwei getrennte Wirkungen. Nach einer Ablehnung darf ausschließlich der konkret bestätigte Remote-Stand ersetzt werden.

**Type:** task

**Blocked by:** 14, 15

**Status:** claimed

## Abnahmekriterien

- [x] Das Menü enthält die ursprünglichen Aktionen. Ein abgelehnter Commit löst keinen Push aus. Ein zurückgewiesener Push lässt den Commit bestehen.
- [x] Ein erneuter Push erzeugt keinen weiteren Commit. Änderungen durch Hooks verhindern das automatische Publizieren.
- [x] Nach Ablehnung zeigt die Rückfrage Ziel, Quelle und erwartete Spitze. Nur eine explizite Lease ist erlaubt. Branchwechsel, anderer Endpunkt und neue Remote-Spitze bleiben geschützt.
- [x] Gescheiterte und erfolgreiche Wiederholung mit lokalem Bare-Remote und erneute Bestätigung nach Inhaltsänderung sind geprüft.

## Comments

15.12.2026 · Welle 2, [Verhalten und Grenzen](../../../docs/adr/0025-manuell-committen-und-pushen.md). Erster gemeinsamer Lauf von `npm run check` bei der Typprüfung gestoppt. Das im Quellstand eingeführte Merkmal remotesStamp fehlte im IPC-Schema.

```text
src/shared/contract/git-actions.ts(21,3): error TS2345
src/shared/contract/git-actions.ts(37,3): error TS2345
src/shared/contract/git-bar.ts(29,3): error TS2345
Property 'Schema und Typ unterscheiden sich in' is missing
```

Zweiter Lauf nach Korrektur des Schemas bei oxlint gestoppt.

```text
src/renderer/src/components/git-bar/GitRunBar.vue:21:26: error vue(return-in-computed-property): Expected to return a value in computed property.
```

Die Laufzeile gibt für nicht sichtbare Aktionen ausdrücklich undefined zurück. [Vollständiger Prüfverlauf](../specs/welle-2.md).

Dritter Lauf von `npm run check` nach 13.386 bestandenen Tests bei einer veralteten Erwartung abgebrochen.

```text
FAIL |node| tests/unit/main/ipc/routes/git-bar.test.ts > routeGitBar (git/06) > liest für die Umgebung des Fensters
AssertionError: expected { ok: true, …(5) } to deeply equal { ok: true, …(4) }
```

Der Routentest prüft nun den Bestätigungsstand für Amend auch ohne vorgemerkte Dateien. Auf Anwendungsstand `694f2b418` mit der Testkorrektur `be6cc8fa7` bestanden anschließend `npm run check` und beide Änderungsprüfungen gegen 3c895c374 und a59cd3420. Beide Browser, Windows-Electron und die Live-Probe mit lokalem Bare-Remote bestanden. [Grenzen und Vorprüfung der Integration](../specs/welle-2.md). Zur gemeinsamen Abnahme vorgelegt.

15.12.2026 · D32 und D36 · Abweichungen nach tatsächlich enthaltener Commit-Historie bestätigen und erst nach erfolgreichem Push ausbuchen.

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
