# Welle 0 · Prüfnachweis und Entscheidungen

Geprüfter Produktstand `e6324d1c4` auf Basis von `73006c62d`. Windows 11 Pro x64, Node 24.20.0, Git 2.48.1.windows.1. Die Untersuchungen verwenden den vorhandenen Code, isolierte Testdaten und reproduzierbare Gegenproben. Sie ändern weder das Produkt noch bestehende Nutzerprofile. Der [Implementierungsplan](../../specs/m15-plan.md) bleibt maßgeblich für die Reihenfolge.

## Entscheidungen für die nächste Welle

| Nachweis | Ergebnis | Auswirkung |
| --- | --- | --- |
| [46 · Anbieter und Identitäten](46-anbieter.md) | Native Bindung liefert Anhaltspunkte für Konto und Session. Terminal und Unteragent sind separat zu qualifizieren. | 52 kann mit belegten Messungen und sichtbaren Lücken beginnen. 51 muss unbekannte Identitäten abweisen. Kein automatischer Zugriff über die CLI. |
| [47 · Speicher](47-speicher.md) | Windows-ASAR belegt zwei Schreiber, Migration, Wiederanlauf und Sicherung. Ein altes Backup enthält alte Rechte und gelöschte Inhalte. | 49 kann das lokale Fundament mit SQLite planen. Rücksicherung stets isolieren, aktuelle Löschungen und Widerrufe vor Aktivierung prüfen. Andere Plattformen vor Freigabe nachweisen. |
| [48 · Projektzuordnung](48-projekt.md) | Ein Git-Projekt kann mehrere Arbeitskopien haben. Gleiche Remote oder gleicher Pfad genügt nicht. | 49 braucht lokale IDs für Projekt und Arbeitskopie. Unklare Bindungen bleiben getrennt. 67 benötigt eine eigene Dateizielprüfung. |

Nach ausdrücklicher Wellenfreigabe können 49 und 52 unabhängig beginnen. Danach folgen 50 und 51 in dieser Reihenfolge. Keine Untersuchung autorisiert Live-Zugriffe, automatische Übergabe oder den Start der Welle. Die drei Nachweise sind Erkenntnisse aus demselben lokalen Checkout und keine unabhängige Systemabnahme gemäß 60 oder 73.

## Gezielte Tests

Je Zeile im Repository mit den lokal installierten Abhängigkeiten ausführen. Die beiden Vitest-Projekte teilen die Dateien nach Konfiguration auf.

```powershell
$tests = 'tests/unit/main/ipc/routes/native-handoff.test.ts tests/unit/main/sessions/native-lifecycle.test.ts tests/unit/main/sessions/direct-session.test.ts tests/unit/main/app/provider-registry.test.ts tests/unit/main/adapters/codex/terminal.test.ts tests/unit/main/adapters/codex/provider.test.ts tests/unit/main/adapters/claude-native/ tests/unit/main/adapters/gemini-provider/ tests/unit/main/adapters/sqlite/ tests/unit/main/git/ticket-worktree.test.ts tests/unit/main/git/worktree-cleanup.test.ts'.Split(' ')
& node_modules/.bin/vitest.cmd run --project node --maxWorkers=2 --reporter=verbose @tests
& node_modules/.bin/vitest.cmd run --project node-io --maxWorkers=2 --reporter=verbose @tests
```

| Projekt | Erfolgreich | Ausgelassen |
| --- | ---: | ---: |
| node | 279 | 2 |
| node-io | 16 | 0 |

Die echte lokale Claude-Laufzeit und eine Dateisymlink-Prüfung ohne ausreichende Windows-Rechte waren ausgenommen. Es wurden weder Anbieterabos verwendet noch Anmeldungen ausgelöst. Die 16 SQLite-Fälle betreffen den bestehenden Sessionadapter und sein Vergleichsmodell. Die separate ASAR-Probe verwendet bewusst synthetische Daten.

## Entscheidungen, die diese Ergebnisse nicht tragen

- Keine pauschale Vertrauensstellung für ein Konto anhand eines Prozessnamens, einer Thread-ID oder einer Modellwahl.
- Keine automatische Wiederherstellung veralteter Freigaben aus einer technisch intakten Sicherung.
- Keine automatische Zusammenlegung unabhängiger Klone und keine Übernahme an einen ungeprüften Dateipfad.
- Kein Versprechen einer erfolgreichen Paketierung auf nicht geprüften Plattformen und kein Schluss von einer Verdichtungsmeldung auf eine auslösbare Anbieteroperation.
