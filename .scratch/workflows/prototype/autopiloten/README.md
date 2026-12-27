# Autopiloten ausprobieren

Entwurf zum Plan [Autopiloten](../../specs/autopiloten.md), Ticket [70](../../issues/70-clickdummy-autopiloten.md).

`npm run clickdummy -- workflows/autopiloten`, dann die Adresse aus der Ausgabe. Als eine Datei: `npm run clickdummy:build -- workflows/autopiloten`, danach `dist/clickdummy.html` öffnen (nicht im Repo).

1. `#leer`: bei „Umsetzen“ auf „Einrichten“, dann „Einschalten“. Dasselbe für „Review“ und „Retro“.
2. „Startet bei“ anklicken und ein anderes Ereignis suchen, etwa „commit“.
3. `#vorschlag`: Den Vorschlag des Agenten prüfen, einschalten oder verwerfen.

| Hash | Was |
| --- | --- |
| `#leer` | Noch kein Autopilot, drei Vorlagen |
| `#uebersicht` | Drei Autopiloten: läuft, braucht dich, wartet |
| `#einrichten` | Aus der Vorlage „Umsetzen“ |
| `#ereignis` | Auswahl des Ereignisses offen |
| `#eigener` | Eigener Workflow, noch ohne Label |
| `#vorschlag` | Vorschlag eines Agenten |
| `#stapel` | Stapel des Rechners und Ansprüche anderer (Ticket 90) |
| `#fastlane` | Fastlane läuft, andere Arbeit ist angehalten |
| `&last` | Zwölf Autopiloten |
| `&offline`, `&abgemeldet` | GitHub nicht erreichbar, nicht angemeldet |

**Echt:** Stile, Dialog, Schalter, Symbole der App und die technischen Namen der vorhandenen Ereignisse. **Erfunden:** alle Autopiloten und Läufe, die Ereignisse der Pull Requests, die drei Workflows der Vorlagen. „GitHub abgleichen“ tut nichts. Texte stehen noch nicht im Katalog. Der bestehende Ticket-Autopilot fehlt in der Liste (offene Frage 1 des Plans).
