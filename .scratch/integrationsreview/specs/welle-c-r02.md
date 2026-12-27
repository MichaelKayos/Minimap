# Welle C · R-02 · Bestätigter Git-Baum

14. Dezember 2026 · [Ausgangsrisiko](zuverlaessigkeit-und-sicherheit.md) · [Workflow 19](../../workflows/issues/19-git-isolation-und-integration.md) · [Entscheidung und Grenzen](../../../docs/adr/0023-bestaetigter-commit.md)

## Reproduktion

Unter Windows mit Git 2.48.1.windows.1 und Node 24.20.0 liefen die Versuche in eigenen temporären Repositories mit isolierter Git-Konfiguration, Testautor und synthetischen Dateien. Der Test in `tests/unit/main/workflows/git.test.ts` durchläuft die echte Bestätigung des Workflow-Schritts einschließlich der erneuten Zustandsprüfung. Der Git-Aufruf wird unmittelbar vor der Wirkung angehalten, um einen zweiten Schreiber deterministisch nachzubilden. Ob ein Nutzer die Parallelität ausdrücklich bestätigt hat oder ein anderer Editor schreibt, kann die Auswahl des Commit-Inhalts nicht ändern.

Vor der Korrektur bestätigte der Test den Baum von A (`617601c79811cbbae338512798318b4e5b70c9ac`). Direkt vor dem Prozessstart von `git commit` merkte ein zweiter Aufruf B vor. Der Workflow meldete Erfolg mit dem Baum von A und B (`f6dc85adf6f1fa7fafdd9d57cf66bf6926145bb3`). Der letzte Vergleich vor dem Aufruf genügte nicht, weil der Befehl den aktuellen Index später selbst las.

## Änderung und Gegenproben

Chat und Workflow nutzen jetzt gemeinsam `src/main/adapters/git-cli/confirmed-commit.ts`. Die Bestätigung bindet den Vergleich an den Elternstand. Nur ein übereinstimmender unveränderlicher Baum wird für `commit-tree` verwendet. Nach Prüfung von Branch, Elternstand, Index und Berechtigung aktualisiert Git die gewählte Referenz mit erwartetem Vorgänger. Bei unklarer Rückmeldung wird derselbe Vorgang nicht automatisch wiederholt.

| Eingriff im temporären Repository | Beobachtung |
|---|---|
| Workflow, B vor `write-tree` vormerken | Abbruch, Elternstand unverändert, beide Dateien weiter vorgemerkt. |
| Workflow, B unmittelbar vor `update-ref` vormerken | Der neue Commit hat exakt Baum A und den erwarteten Elternstand. B bleibt vorgemerkt. Der konfigurierte Testautor bleibt erhalten. Eine erneute Bestätigung des alten Auftrags wird abgewiesen. |
| Workflow, den Branch vor der Referenzänderung auf einen anderen Commit mit gleichem Baum setzen | Die Referenzprüfung scheitert. Der fremde Commit und die Vormerkung bleiben erhalten. Auf den ungewissen Ausgang folgt kein zweiter Commit. |
| Workflow, Signaturpflicht aktivieren oder im letzten Schritt die Freigabe widerrufen | Kein Referenzwechsel. Bei Signaturpflicht entsteht auch kein Commit-Objekt. |
| Chat, vor der letzten Branchprüfung zu einem anderen Branch mit derselben Eltern-ID wechseln | Abbruch, beide Branches bleiben beim bisherigen Commit. |
| Chat, erst beim Aufruf von `update-ref` HEAD auf einen anderen Branch setzen | Nur der bestätigte Branch erhält den geprüften Baum mit dem erwarteten Elternstand. HEAD zeigt weiterhin auf den unveränderten anderen Branch. |
| Chat, nach der Vorschau einen Hook unter `.git/hooks/pre-commit` ohne eigene Konfiguration anlegen | Die Aktion wird noch vor `write-tree` abgewiesen. HEAD bleibt unverändert. |
| Chat, vor `update-ref` die Arbeitsfassung vormerken und die Antwort nach erfolgreichem Aufruf verlieren | Der Commit enthält den zuvor geprüften Baum. Die spätere Änderung bleibt vorgemerkt. Die alte Bestätigung erzeugt keinen zweiten Commit. |

Die Chat-Gegenproben stehen in `tests/unit/main/adapters/git-cli/native-publish.test.ts`. Die Tests prüfen außerdem eine geänderte Vormerkung vor Bestätigung, lokale Hook-Einstellungen und Signaturpflicht. Projekte mit solchen Anforderungen verwenden weiterhin das Terminal. Die App richtet keine Hooks ein und ändert weder Identität noch Git-Konfiguration.

## Prüfstand

Der erste Regressionstest scheiterte am Baumvergleich. Nach der Korrektur bestanden alle 170 Tests aus sechs Dateien mit `vitest run --maxWorkers 2 tests/unit/main/workflows/git.test.ts tests/unit/main/adapters/git-cli/`. Nach Auslagerung der Commit-Antworten meldet die statische Komplexitätsprüfung für `native-publish.ts` keinen Befund. ESLint für die neun beteiligten TypeScript-Dateien und `git diff --check` bestanden. Für den integrierten Stand gelten die gemeinsamen Ergebnisse der Welle. Keine externen Konten oder Modellaufrufe, keine Änderung an M15–M17.
