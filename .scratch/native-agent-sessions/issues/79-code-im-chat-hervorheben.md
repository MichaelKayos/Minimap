# 79: Code in Antworten mit Syntaxfarben

**What to build:** Codeblöcke in Antworten einer nativen Session erscheinen mit Syntaxfarben wie in der Lesesicht und der Dateivorschau, ohne dass die laufende Antwort ruckelt oder der Kopierknopf aus 78 verloren geht.

**Type:** task

**Blocked by:** 78

**Status:** needs-triage

Heute rendert `NativeTranscript.vue` Antworten synchron mit `renderMessageMarkdown` (ohne Hervorhebung). Die Lesesicht nutzt den Worker (`renderer.render({ kind: 'markdowns', profile: 'chat' })` in `use-reading-history.ts`), der mit `highlighterFor` Zeilen und Farben setzt. Der Wechsel betrifft das Darstellen während der Übertragung, den Zwischenspeicher `answers`, die Suche im Chat (`data-find-text`) und die inaktiven Links (`data-href`).

## Abnahmekriterien

- [ ] Ein Codeblock mit bekannter Sprache in einer fertigen Antwort zeigt Syntaxfarben; ohne bekannte Sprache bleibt er einfarbig.
  - Prüfung: standard · Komponententest und Bild · manual
- [ ] Die gerade übertragene Antwort bleibt Klartext wie heute und springt beim Abschluss nicht in der Höhe.
  - Prüfung: review · Film des Übergangs aus der Live-App · manual
- [ ] Kopieren über den Knopf am Block liefert den Code ohne Zeilennummern; Links in Antworten bleiben inaktiv; die Suche im Chat findet Text im Code.
  - Prüfung: standard · Komponententests · manual

## Comments
- 2026-12-19: Umnummeriert von 56 auf 79; die Nummer war im Bereich doppelt vergeben (M15 und main).
