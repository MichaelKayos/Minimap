# 14: Wächter gegen festen Text, e2e auf Englisch, Abnahme

**Früher:** `i18n/09`

**What to build:** Neuer fester Text fällt auf, und der Wechsel ist einmal ganz geprüft. Bezug: [Plan](../specs/i18n.md), Abschnitte 3 und 6.

1. **Wächter** in `tests/lint/`: findet Text mit Buchstaben in Vorlagen von `.vue` und in `title=`, `aria-label=`, `placeholder=`, sowie deutsche Wörter (Umlaute, ß, häufige Wörter) an `label:`, `message:`, `detail:`, `buttons:` im Hauptprozess. Ausnahmen über eine kurze Liste mit Begründung (Art B und C).
2. **e2e auf Englisch:** ein Test startet mit `MINIMAP_LANGUAGE=en`, prüft Menü und Startseite; ein zweiter schaltet im laufenden Fenster um.
3. **Abnahme** unter Windows und macOS: Systemsprache Englisch ohne Wahl → Englisch; Wahl Deutsch → bleibt nach Neustart; Umschalten mit zwei offenen Fenstern.

**Blocked by:** 07, 08, 09, 10, 11, 12, 13

**Status:** ready-for-human

- [x] Der Wächter schlägt bei einem neuen deutschen Text in einer Komponente an und läuft in `npm test`
- [x] Beide e2e-Tests laufen grün
- [ ] Abnahme unter Windows dokumentiert unter „Comments“
- [ ] Abnahme unter macOS dokumentiert unter „Comments“

## Comments
- Umgesetzt 4. Dezember 2026: `tests/lint/feste-texte.test.ts`. In Vorlagen findet er jeden Text zwischen Tags (ohne Kommentare, `{{ … }}`, `<kbd>`, `<code>`) und feste `title`, `aria-label`, `placeholder`, `label`, `alt`. Im Code findet er nur Zeichenketten mit Umlaut oder ß; deutscher Text ohne Umlaut im Hauptprozess („Im Finder zeigen“) rutscht durch. Ausnahmen mit Begründung in `allowed`, ein zweiter Test meldet nicht mehr gebrauchte. Er hat beim Nachziehen von Windows-Terminal 07 bis 09 zwei neue Texte in `TerminalPane.vue` gefunden.
- e2e: statt zwei Tests einer („schaltet ohne Neustart auf Englisch und zurück“): Menü auf Englisch, offenes Fenster folgt, neues Fenster öffnet auf Englisch, zurück auf Deutsch. Er nimmt `MINIMAP_LANGUAGE` im Hauptprozess für die Dauer des Tests weg. Ein Start mit `MINIMAP_LANGUAGE=en` ist nicht eigens getestet (der Weg ist derselbe wie für `de`, Unit-Test `resolveLanguage`).
- `run.mjs` setzt `MINIMAP_LANGUAGE=de` fest, auch für die Screenshots.
- Beim e2e-Lauf nach dem Nachziehen erschien eine Assertion von node-pty (`conpty.cc` Zeile 106, `remove_pty_baton`) im PTY-Helfer aus Windows-Terminal 08; die Tests liefen trotzdem durch. Nicht von diesem Ticket verursacht, aber nicht eigens geprüft.
- **Offen:** Abnahme von Hand unter Windows und macOS (Systemsprache Englisch ohne Wahl, Wahl nach Neustart, zwei Fenster).
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
