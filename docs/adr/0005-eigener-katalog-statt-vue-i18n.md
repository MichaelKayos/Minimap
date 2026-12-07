# Eigener Katalog statt vue-i18n

Die Texte der Oberfläche stehen in einem eigenen, kleinen Katalog unter `src/shared/i18n/`, nicht in `vue-i18n` oder einer anderen Bibliothek. Menüs, Dialoge und Fehlermeldungen entstehen im Hauptprozess; `vue-i18n` deckt nur die Vue-Oberfläche ab, und eine zweite Lösung für den Hauptprozess hieße zwei Formate für dieselben Texte. Der Katalog in `shared` darf laut den Grenzen in `eslint.config.js` von beiden Seiten gelesen werden.

Der Katalog ist TypeScript, kein JSON: `de/` ist die Quelle, `en/` hat deren Typ. Fehlt ein Eintrag oder passt ein Parameter nicht, scheitert `npm run typecheck`. Einträge mit Parametern sind Funktionen; Anführungszeichen und Einzahl/Mehrzahl gehören so zur Sprache, nicht zum Aufruf. Zugriff über das Objekt (`m().menu.file.quit`), nicht über Schlüssel als Zeichenketten, damit Tippfehler der Typprüfung auffallen.

Was das kostet: keine Werkzeuge für Übersetzer, keine ICU-Syntax. Für zwei Sprachen und eine private App genügt das. Kommt eine Sprache mit schwierigen Mehrzahlformen dazu, hilft `Intl.PluralRules` im Katalog.

Fehlermeldungen (`Failure.message`) übersetzt der Hauptprozess beim Entstehen. Eine schon gezeigte Meldung bleibt nach einem Wechsel der Sprache in der alten stehen; Schlüssel und Parameter über den IPC-Vertrag zu schicken, wäre mehr Umbau, als das wert ist.

Grundlage: [Plan](../../.scratch/app-rahmen/specs/i18n.md), Abschnitt 4; entschieden am 4. Dezember 2026.
