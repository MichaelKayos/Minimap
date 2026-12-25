# Remote Control ausprobieren

Clickdummy zu [remote-control/01](../../issues/01-clickdummy.md), Plan: [Ausbau](../../specs/ausbau.md).

- Mit Neuladen: `npm run clickdummy -- remote-control/ausbau`
- Als Datei: `npm run clickdummy:build -- remote-control/ausbau` schreibt `dist/clickdummy.html` (nicht im Repo)

Am Rechner steht die Seite in einem Handyrahmen (390 × 844), auf einem Handy füllt sie den Bildschirm.

## Durchklicken

0. **Von der Idee zum Backlog** ([Plan](../../specs/idee-bis-pr.md), noch nicht angenommen): Idee beschreiben, drei Fragen beantworten, unter „Entwurf“ den Draft-PR anlegen und an den Autopiloten geben. Im Backlog kommt alle zwölf Sekunden ein Ticket dazu.

1. **Freigabe:** „Kontingent nach Ablauf neu lesen“ öffnen, Diff lesen, „Einmal erlauben“.
2. **Nur lesen:** „Suchindex auf Teilstrings umstellen“ läuft in einem externen Terminal. „In neuem Chat fortsetzen“ öffnet das Formular mit der Übergabe.
3. **Pull Request:** #356 öffnen, Änderungen, Prüfungen und Diskussion ansehen, von dort eine Session starten.
4. **Neue Session:** Auftrag eingeben und starten; der Agent antwortet nach ein paar Sekunden.

## Hash-Links

| Zustand | Was |
|---|---|
| `#idee`, `#grilling`, `#entwurf`, `#entwurf-fertig` | Idee beschreiben, offene Frage, wachsender und vollständiger Entwurf |
| `#pr-autopilot`, `#pr-frage` | Autopilot arbeitet, Autopilot braucht dich |
| `#sessions` | alle Sessions nach Status |
| `#freigabe`, `#chat` | Chat mit offener Freigabe, laufender Chat |
| `#extern`, `#extern-frage` | externes Terminal, laufend und mit offener Frage |
| `#terminal` | Terminal in Minimap, Verlauf und Bildschirm |
| `#neu`, `#fortsetzen` | neue Session, Fortsetzung einer externen |
| `#prs`, `#pr`, `#pr-dateien`, `#pr-pruefungen`, `#pr-diskussion` | Liste und Details |
| `#geraet` | Verbindung und Rechte |

Dazu mit `&`: `last` (43 Sessions, 35 Pull Requests), `breit` (Tablet oder Browser), `leer`, `ohne-rechte`, `offline`, `panel`.

## Echt und erfunden

- **Echt:** Tokens und Grundstile, Statuswörter, PR-Stufen und viele Texte aus dem Katalog, Verlaufszeilen (`ReadingRow`), Markdown, Diff (`DiffTable`), Anbieterzeichen.
- **Erfunden:** alle Sessions und Pull Requests, die Antworten des Agenten, die Modelllisten, die Verbindung. Nichts wird gespeichert.

## Bekannte Grenzen

- Neue Texte (`texte.ts`) gibt es nur auf Deutsch.
- Seitentitel sind 20 px groß; diese Stufe fehlt in `DESIGN.md`.
- „Installieren“ tut nichts; der Schalter für das neue Recht im Bedienfeld am Rechner ist nicht gezeichnet.
- Der Knopf „Prototyp“ überdeckt in schmalen Fenstern den unteren Rand (user-interface/19).
