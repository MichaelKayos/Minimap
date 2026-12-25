# Code dokumentieren

Die [Code-Dokumentation](../code-doku.md) entsteht aus den Doc-Kommentaren unter `src/` und den Dokumenten unter `docs/`. Die erzeugten Seiten liegen in `artifacts/code-doku/` und nie im Repository: Wer dort etwas ändern will, ändert den Kommentar oder das Dokument. Gründe: [ADR 0051](../adr/0051-code-dokumentation-aus-dem-quelltext.md).

## Was wohin

| Aussage | Ort |
|---|---|
| Wofür ein Modul da ist | Kopfkommentar der Datei |
| Was ein Aufrufer wissen muss: Vertrag, Einheit, Grenzfall, Grund | Doc-Kommentar am Export |
| Was ein Aufrufer nicht wissen muss | `//` im Rumpf; steht nicht in der Dokumentation |
| Wie Teile zusammenspielen | `docs/architecture.md` oder ein Rezept |
| Warum so und nicht anders, über ein Modul hinaus | ADR |

## Ein guter Kommentar

1. **Der erste Satz steht allein.** Übersichten und die Suche zeigen nur ihn. Er sagt, was der Leser bekommt, nicht wie es gebaut ist.
2. **Nur, was Name und Typ nicht sagen.** `/** Liefert den Namen. */` an `getName(): string` ist Rauschen; dann lieber kein Kommentar.
3. **Der Kopfkommentar** ist der erste Kommentar der Datei. Danach folgt eine Leerzeile, ein Import oder ein weiterer Doc-Kommentar, sonst gilt er der Deklaration darunter. `@packageDocumentation` braucht es nicht. In einer `.vue` steht er am Anfang des `<script setup>`.
4. **`@param name - Text`** nur, wo ein Parameter mehr braucht als seinen Namen. `@returns` und `@throws` nach derselben Regel; erwartete Fehler sind Ergebnisse mit `reason`, keine Ausnahmen.

```ts
/**
 * Welche Worktrees Minimap zum Aufräumen anbietet, rein aus dem Stand von Git (`worktree-status.ts`).
 */
import type { Worktree } from './worktree'

/** Ein Worktree gilt nach dieser Zeit ohne Commit als unbenutzt, in Millisekunden. */
export const IDLE_AFTER = 12 * 60 * 60 * 1000
```

## Verweise

Diese Schreibweisen werden von selbst zum Link, wenn das Ziel eindeutig ist:

- ein Symbol in Backticks: `` `composeCall` ``,
- eine Datei: `` `src/main/ports/git.ts` `` oder nur `` `git.ts` ``,
- ein Dokument: `docs/architecture.md`, `GLOSSARY.md`,
- eine Entscheidung: ADR 0024.

`{@link …}` geht auch, ist aber selten nötig. Die Dokumente unter `docs/` verlinken wie bisher relativ; ein Link auf einen Ordner unter `src/` führt zur Seite des Bereichs, einer auf eine Datei ohne eigene Seite zu GitHub.

## TSDoc

ESLint prüft die Syntax (`tsdoc/syntax`). Die häufigen Fehler:

- `{`, `}`, `<`, `>` und `@` im Text gehören in Backticks.
- Ein Codestück in Backticks steht auf einer Zeile.
- Beispiele, JSON und Bäume stehen in einem Codeblock mit Sprache.
- Ein Backtick in Backticks geht nicht; das Wort ausschreiben.

## Ein Dokument aufnehmen

Rezepte (`docs/howto/`) und Entscheidungen (`docs/adr/`) erscheinen von selbst. Ein anderes Dokument braucht einen Eintrag unter `projectDocuments` in `scripts/code-doku/build.mjs`.

## Ansehen und nachschlagen

```bash
npm run code-doku -- src/main/git        # Vorschau eines Ordners, ohne Prüfung der Links
npm run code-doku                        # alles, mit Prüfung der Links
npm run code-doku:suche -- composeCall   # im Terminal, direkt aus dem Quelltext
```

Die Seite öffnet sich über `artifacts/code-doku/index.html`. In der CI baut sie der Workflow „Code-Dokumentation“ und legt sie als Artefakt `code-doku` ab.
