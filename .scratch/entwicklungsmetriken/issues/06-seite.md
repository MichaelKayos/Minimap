# 06: Seite „Metriken“ und Dialog „Zuordnung“

**What to build:** Die Seite und der Dialog aus dem abgenommenen Clickdummy, mit echten Daten und in beiden Sprachen.

**Plan:** [Spezifikation](../spec.md), Entscheidungen 2 bis 9; [Clickdummy](../prototype/seite/README.md)

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Von Hand zu prüfen: die Seite im echten Projekt Minimap, verglichen mit `npm run metriken`.

## Abnahmekriterien

- [ ] Alle Zustände des Clickdummys gibt es: Stand, Verlauf offen, Zuordnung, ohne GitHub, noch nie abgerufen, Abruf läuft, nicht angemeldet.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Der erste Abruf mit GitHub fragt zuerst die Zuordnung ab, der häufigste Workflow ist vorgewählt; gespeichert wird erst nach Ansicht der Änderung.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Der Verlauf ist mit Pfeiltasten, Pos1 und Ende bedienbar; jede Woche nennt Zeitraum, Wert, Streuung und Anzahl.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Texte stehen im Katalog in Deutsch und Englisch, Zahlen und Daten folgen der Sprache.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Keine Statusfarbe, höchstens ein Hauptknopf, kein Text unter 12 px.
  - Prüfung: review · Bilder bei 1280, 1030 und 700 px gegen den Clickdummy · manual
- [ ] Die Entwürfe ziehen nach `src/` um; der Clickdummy importiert sie von dort.
  - Prüfung: standard · `npm run clickdummy:build -- entwicklungsmetriken/seite` grün · manual

## Comments
