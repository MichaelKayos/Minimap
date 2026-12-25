# Befunde: Kern abgesichert (agenten-zugriff/37)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `26a9b9a3f`, Branch `pr-369/stand`. Kein P0, kein P1. **Behebung:** KERN-1 bis 3 behoben mit `4ced2cc58`, nachgeprüft und gegengeprüft; KERN-3 nicht auf einem Mac

**Kriterien:** Am Code belegt sind 1, 2b, 3 und 4a. 2a ist belegt: `npm run test:kern` am echten Build von `1780e4b0a` grün. Offen bleibt 4b (Dauer in der CI steht nicht im Ticket). Gegenprobe zu U-A1: Alle üblichen Formen eines Imports von `electron` außerhalb des Adapters scheitern, an sechs Orten nachgestellt. Die sechs Ausnahmen sind genau der heutige Bestand, keine geänderte `expect(`-Zeile schwächt eine Prüfung ab.

## KERN-1. P2 · Zwei Formen des Imports von electron meldet keine Prüfung

**Stelle:** eslint.config.js:137 und :626 (`sourcesOf`)

**Befund:** `import()` mit Backticks um `electron` und `createRequire(import.meta.url)('electron')` bleiben ohne Meldung, bei ESLint und bei oxlint. Die Lücke ist älter als das Ticket, das aber genau diese Regel ändert. Im Bestand kommt keine der Formen vor.

**Vorschlag:** Einen Selektor für `ImportExpression` mit `TemplateLiteral` ohne Ausdrücke und einen für den Aufruf mit dem Literal `electron` ergänzen, je mit Fall in tests/lint/luecken-der-regeln.test.ts.

## KERN-2. P2 · Lauf kern übersieht electron, wenn die Datei es daneben schon benannt importiert

**Stelle:** tests/node-core/register.mjs:11-33

**Befund:** Neben `import { app } from 'electron'` ergeben `await import('electron')` mit `clipboard` im `try`, dasselbe mit `?.` und `createRequire` alle `problems: []`. `note(…)` läuft nur, wenn die Datei keinen benannten Import hat. Heute gibt es unter src/main keinen solchen Fall; die Zusage aus Kriterium 2 gilt für diese Formen aber nicht.

**Vorschlag:** Immer alle Namen von `electron` exportieren, je mit Aufzeichner, oder dynamisches Laden eigens notieren. Test mit benanntem Import und `await import('electron')` in einer Datei.

## KERN-3. P2 · test:kern kann unter macOS nicht grün werden

**Stelle:** tests/node-core/run.mjs:20; tests/autopilot-cli/environment.mjs:12, :30; Zusage in docs/electron-testing.md:25

**Befund:** Das Vertrauen steht unter dem Pfad aus `tmpdir()`, der Kern fragt den mit `realpath` aufgelösten. Unter macOS ist `/var` ein Verweis auf `/private/var`, beide passen also nicht zusammen. Mit einem Verweis als `TMPDIR` unter Linux ist der ungleiche Schlüssel nachgestellt, der Rest am Code geschlossen; auf einem Mac lief es nicht. Die CI (Linux) trifft es nicht.

**Vorschlag:** `realpath(await mkdtemp(…))` wie in tests/e2e/run.mjs:244, oder die Zusage für macOS streichen.

## Offene Frage an die Umbau-Sitzung

Exportiert eine der sechs Ausnahmedateien oder ein Modul aus `adapters/electron` das Objekt `app` weiter, meldet ESLint einen Import davon in `src/main/app` nicht. Plan (E15) und Ticket sprechen nur vom Import von `electron` selbst. Soll das auch verboten sein?

## KERN-N1. P2 · Lauf kern verschluckt electron, wenn createRequire einen Ordner oder eine fehlende Datei als Anker hat

**Stelle:** tests/node-core/register.mjs:30. Der Hook liest den Importeur und wirft selbst, bevor er etwas notiert; ein `try` mit leerem `catch` schluckt das. Nachgestellt. Älter als die Behebung, im Bestand kommt der Fall nicht vor.

**Vorschlag:** Lässt sich der Importeur nicht lesen, „electron als ganzes Modul“ notieren statt zu werfen. In einer Kopie erprobt.

## KERN-N2. P2 · Die neue Regel meldet in Dateien mit createRequire auch Aufrufe, die nichts laden

**Stelle:** eslint.config.js:640-642. `console.log('electron fehlt')`, `map.get('electron')` und in Tests `vi.mock('chokidar')` ergeben Fehler, sobald die Datei `createRequire` nennt. Nachgestellt, im Bestand ohne Treffer.

**Vorschlag:** `CallExpression[callee.type=/^(Identifier|CallExpression)$/]` verwenden, dazu ein Gegenfall im Test. In einer Kopie erprobt.

**Behebung von KERN-N1 und KERN-N2:** behoben mit `ca6163cff` (gemergt `a7224967b`), nachgeprüft und gegengeprüft. Der Umbau von register.mjs ändert kein Verhalten.

## KERN-N3. P2 · Der engere Selektor lässt ladende Aufrufe durch, die vorher rot waren

**Stelle:** eslint.config.js:643, Kommentar :633-634. Gilt für alle Module mit `source`, also auch node-pty, chokidar und ripgrep.

**Befund:** Neben `createRequire` meldet ESLint nicht mehr: `(createRequire(…) as …)('electron')`, `load!('electron')`, `m.load('electron')`, `this.load('electron')`. Keine andere Regel fängt sie auf. Der Lauf `kern` sieht sie nur, wenn der Code dort durchlaufen wird, und nur für electron. Im Bestand kommt keine der Formen vor.

**Vorschlag:** `TSAsExpression` und `TSNonNullExpression` in `callee.type` ergänzen, je mit einem Fall in luecken-der-regeln.test.ts (erprobt, die Fehlmeldungen aus KERN-N2 kommen nicht zurück). Für einen Lader als Eigenschaft: im Kommentar und im Ticket als nicht erkannt nennen.

**Behebung von KERN-N3:** behoben mit `a7100a40c`, nachgeprüft: Cast und `!` sind wieder rot. Ein Lader als Eigenschaft bleibt unerkannt und ist im Kommentar so genannt.
