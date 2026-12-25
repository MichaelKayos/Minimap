# 68: Bibliothek: Versuch mit Nuxt UI als Abhängigkeit

**What to build:** Ein Wegwerf-Versuch misst, was Nuxt UI als Abhängigkeit kostet und ob es neben den eigenen CSS-Modulen und `DESIGN.md` besteht.

**Type:** prototype

**Blocked by:** –

**Status:** wontfix

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · Discovery · Entscheidungen 2, 5, 9

Steht vor dem ersten Bau-Ticket (Befund 9 der Prüfung): Wird Nuxt UI Abhängigkeit, sind die Komponenten und „bei gleichem Aussehen“ neu zu entscheiden. Der Code wird verworfen.

## Abnahmekriterien

- [ ] Auf einem Wegwerf-Branch ist eine Meldung einer Ansicht (Fehler mit Ausweg) mit Nuxt UI gebaut, in Vue mit Vite ohne Nuxt (`router: false`).
  - Prüfung: review · Branch im Kommentar genannt · manual
- [ ] Gemessen: Größe des Einstiegs vor und nach dem Versuch, und ob das Budget hält.
  - Prüfung: standard · Zahlen aus `npm run budget` im Kommentar · manual
- [ ] Der Kommentar sagt, was Tailwind neben `styles/*.css` bedeutet, ob das Aussehen mit den Werten aus `tokens.css` zu treffen ist und was gegen `DESIGN.md` steht (keine Schatten, „Don't add notifications“ gegen `useToast`).
  - Prüfung: review · Liste der Punkte mit Beleg · manual
- [ ] Der Nutzer entscheidet: Abhängigkeit oder nur Vorbild; die Entscheidung steht nummeriert im Plan.
  - Prüfung: critical · Der Nutzer bestätigt im Kommentar · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
- 2026-12-24, entfällt: Nuxt UI wird keine Abhängigkeit, es bleibt Vorbild für Architektur und Aufbau (Luis, Entscheidung 9).
