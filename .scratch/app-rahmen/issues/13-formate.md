# 13: Formate: Zeit und Zahlen

**Früher:** `i18n/08`

**What to build:** Zeit und Zahlen folgen der Sprache der App. Bezug: [Plan](../specs/i18n.md), Abschnitt 4.5.

- `format.ts`: `timeFormat` wird `timeFormat(language)`, zwischengespeichert je Sprache. Aufrufer lesen die Sprache reaktiv.
- `start-steps.ts`: `seconds` ebenso.
- `explorer/entries.ts`: `byName` bleibt beim Collator `de` (Begründung im Plan), mit Kommentar.

**Blocked by:** 06

**Status:** resolved

- [x] Kein `'de'` oder `'de-DE'` mehr in Formatierern der Oberfläche, außer `byName`
- [x] Unit-Test: dieselbe Zeit und Dauer in beiden Sprachen (`1,5 s` / `1.5 s`)
- [x] Umschalten ändert gezeigte Zeiten ohne Neuladen

## Comments
- Umgesetzt 4. Dezember 2026: `format.ts` hat jetzt `formatTime(value)` statt `timeFormat`, `start-steps.ts` ein internes `seconds(value)`; beide nehmen `currentLocale()` und legen den Formatierer je Sprache einmal an. Weil die Sprache aus einem reaktiven Wert kommt, zeichnen Vorlagen neu, wenn sie wechselt. `FileSearch.vue` nimmt `currentLocale()` (Ticket 06). `byName` in `explorer/entries.ts` bleibt bei `de`, mit Kommentar.
- `src/renderer/src/format.test.ts` prüft Zeit und Dauer in beiden Sprachen. „Ohne Neuladen“ gilt nach Bauart (reaktive Sprache), in der laufenden App nicht eigens angesehen.
- Feinschliff 23 (4. Dezember 2026): drittes Kriterium wieder geöffnet. Es galt nur nach Bauart (reaktive Sprache), kein Test und kein Blick in die App belegt es. Offen: Zeiten auf Kacheln und in der Schrittliste vor und nach dem Umschalten vergleichen (in der laufenden App zu prüfen, Agent mit Computer-Use oder Luis).
- Geprüft 4. Dezember 2026 (Feinschliff 24): in der paketierten App mit fünf laufenden Sessions (echtes `claude`, `D:\\Projects\\test`) über das Menü Ansicht → Sprache umgeschaltet: Deutsch → English → Deutsch, ohne Neuladen (eine Marke im `window` blieb erhalten). Die Zeiten auf den Kacheln wechselten von „vor 1 Min.“ zu „1 min. ago“ und zurück. Die Schrittliste lief dabei nicht (kein Start offen), darum nur Kacheln gesehen.
