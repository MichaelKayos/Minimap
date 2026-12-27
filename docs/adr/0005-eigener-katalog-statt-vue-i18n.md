# Eigener Katalog statt vue-i18n

Die Texte der Oberfläche stehen in einem eigenen, kleinen Katalog unter `src/shared/i18n/`, nicht in `vue-i18n` oder einer anderen Bibliothek. Menüs, Dialoge und Fehlermeldungen entstehen im Hauptprozess; `vue-i18n` deckt nur die Vue-Oberfläche ab, und eine zweite Lösung für den Hauptprozess hieße zwei Formate für dieselben Texte. Der Katalog in `shared` darf laut den Grenzen in `eslint.config.js` von beiden Seiten gelesen werden.

Der Katalog ist TypeScript, kein JSON: `de/` ist die Quelle, `en/` hat deren Typ. Fehlt ein Eintrag oder passt ein Parameter nicht, scheitert `npm run typecheck`. Einträge mit Parametern sind Funktionen; Anführungszeichen und Einzahl/Mehrzahl gehören so zur Sprache, nicht zum Aufruf. Zugriff über das Objekt (`m().menu.file.quit`), nicht über Schlüssel als Zeichenketten, damit Tippfehler der Typprüfung auffallen.

Was das kostet: keine Werkzeuge für Übersetzer, keine ICU-Syntax. Für zwei Sprachen und eine private App genügt das. Kommt eine Sprache mit schwierigen Mehrzahlformen dazu, hilft `Intl.PluralRules` im Katalog.

Fehlermeldungen (`Failure.message`) übersetzt der Hauptprozess beim Entstehen. Eine schon gezeigte Meldung bleibt nach einem Wechsel der Sprache in der alten stehen; Schlüssel und Parameter über den IPC-Vertrag zu schicken, wäre mehr Umbau, als das wert ist.

Grundlage: [Plan](../../.scratch/app-rahmen/specs/i18n.md), Abschnitt 4; entschieden am 4. Dezember 2026.

## Nachtrag vom 25. Dezember 2026: Zwei Zugänge in der Oberfläche

Der Katalog war auf 730 KB gewachsen und machte 73 % dessen aus, was die Oberfläche vor dem ersten Bild lädt. Jeder neue Text eines beliebigen Bereichs vergrößerte den Einstieg.

- **Aufteilung nach Zeitpunkt, nicht nach Sprache.** Der Einstieg nimmt `use-start-i18n.ts` mit den Texten der Startseite in beiden Sprachen, nachgeladene Ansichten nehmen `use-i18n.ts` mit dem ganzen Katalog. Hauptprozess, Preload und Handyseite lesen weiter `src/shared/i18n/index.ts`.
- **Alles bleibt synchron.** Welche Texte geladen sind, folgt allein aus dem Import. Keine Ansicht wartet auf Texte, und ein Wechsel der Sprache wirkt sofort in beiden Zugängen, weil sie dieselbe Sprache lesen.
- **Verworfen: nur die gewählte Sprache laden** (performance/04). Der Einstieg wüchse weiter mit jedem Bereich, und der Wechsel würde asynchron.
- **Durchgesetzt vom Build.** `npm run budget` nennt jeden Text im Einstieg, der nicht unter `startTexts` steht. Der Typ `StartMessages` kennt nur die Texte der Startseite.

Grundlage: [Recherche](../../.scratch/performance/research/einstieg-verkleinern/bericht.md) und [Plan](../../.scratch/performance/specs/einstieg-verkleinern.md); entschieden am 24. Dezember 2026.
