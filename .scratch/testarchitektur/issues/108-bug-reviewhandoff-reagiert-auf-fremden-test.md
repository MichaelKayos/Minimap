# 108: Bug: Tests zu `ReviewHandoff` und `use-follow-language` stören sich im gemeinsamen Lauf

**What to build:** Beide Testdateien laufen auch in derselben Umgebung (`--no-isolate`) ohne unbehandelte Fehler.

**Type:** bug

**Blocked by:** –

**Status:** needs-triage

Laufen die Tests zu `ReviewHandoff` und `tests/unit/renderer/src/composables/use-follow-language.test.ts` in einem Lauf ohne Trennung, bestehen alle Tests, aber Vitest meldet drei unbehandelte Fehler und endet damit rot. Dreimal derselbe:

```
⎯⎯⎯⎯ Unhandled Rejection ⎯⎯⎯⎯⎯
TypeError: Cannot read properties of undefined (reading 'reviewHandoff')
 ❯ ComputedRefImpl.fn src/renderer/src/components/preview/ReviewHandoff.vue:16:46
```

Vermutung, nicht belegt: Eine Ansicht aus den Tests zu `ReviewHandoff` bleibt eingehängt und rendert neu, wenn der andere Test die Sprache wechselt; ihr Katalog ist dann nicht geladen.

## Abnahmekriterien

- [ ] Die Ursache steht im Ticket: ein Rest aus einem Test oder ein Fehler der App beim Wechsel der Sprache. Kann er in der App auftreten, zeigt ihn ein eigener Test.
  - Prüfung: standard · Kommentar mit Beleg · manual
- [ ] Der gemeinsame Lauf ohne Trennung meldet keine unbehandelten Fehler, ohne dass eine Meldung unterdrückt wird.
  - Prüfung: standard · Lauf beider Dateien mit `--no-isolate` · manual

## Comments

- 2026-12-25: Nebenbefund aus der Gegenprüfung von CALM-1. Zuerst in einem Lauf über 810 Testdateien, dann auf `pr-369/stand` nachgestellt (19 Tests bestanden, 3 Fehler) mit `npx vitest run --project dom --no-isolate --maxWorkers=1 tests/unit/renderer/src/components/preview/ReviewHandoff tests/unit/renderer/src/composables/use-follow-language`. Er bestand schon vor der Behebung: Mit den Composables des Standes davor treten dieselben drei auf.
