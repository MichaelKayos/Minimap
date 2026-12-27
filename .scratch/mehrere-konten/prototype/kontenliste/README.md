# Clickdummy: Kontenliste und Kontowahl (mehrere-konten/05)

Das echte Fenster der App (`App.vue`, Umgebung „Nordlicht“ aus den Beispieldaten von `npm run dev:web`) mit der echten Seite Einstellungen und dem echten Startdialog. Neu sind der Abschnitt **Anbieter › Konten** und die **Kontowahl** im Startdialog. Grundlage: [Entwurf](../../specs/konten.md) Q2, Q3, Q5, Q7, Q9, Q12, Q13, Q16, Q17, Q18 und die Tabelle der Kontozustände.

```sh
npm run clickdummy -- mehrere-konten/kontenliste        # Dev-Server mit Neuladen, Port 5175 oder der nächste freie
npm run clickdummy:build -- mehrere-konten/kontenliste  # dist/clickdummy.html, öffnet über file:///
```

## Durchklicken

1. `#liste`: Einstellungen › Anbieter › Konten. Je Anbieter eine Liste in fester Reihenfolge: Name, darunter Ordner und Kontingentfenster, rechts der Kontozustand als Wort und die Aktionen. Unter den Claude-Konten das Standardkonto für alle Ordner und für diesen Ordner.
2. „Konto hinzufügen …“: Name eintippen, der Ordner `~/.claude-<name>` wird mitgeschrieben, bis man ihn selbst ändert. „Wählen …“ steht für den Ordnerdialog und setzt `~/.claude-test`, einen vorhandenen Ordner: Er wird ohne Rückfrage übernommen. Jeder andere Ordner fehlt, Minimap fragt dann, ob es ihn leer anlegt. Das neue Konto steht abgemeldet in der Liste.
3. „Umbenennen“: Der Name wird zum Feld, Enter speichert, Esc bricht ab. Ein Name, den ein anderes Konto schon trägt, sperrt „Speichern“ und zeigt „Name vergeben“.
4. „Entfernen“: Unter der Zeile fragt Minimap nach. Läuft eine Session des Kontos („Arbeit“ hat zwei), steht dort stattdessen die Zahl der laufenden Sessions und „Schließen“. Das erste Konto („Privat“, `~/.claude`) hat kein „Entfernen“, Codex und Ollama haben weder „Umbenennen“ noch „Entfernen“.
5. „Anmelden …“: steht für das Minimap-Terminal mit dem Anmeldebefehl der CLI (Q17). Der Zustand heißt „Anmeldung im Terminal“, nach knapp zwei Sekunden „angemeldet“. „Abmelden“ setzt sofort „abgemeldet“.
6. `#startdialog`: „Neue Session“ mit Claude Code. Unter Anbieter und Art steht „Konto“, vorbelegt mit dem Standardkonto dieses Ordners („Arbeit“), darunter seine Kontingentfenster. Nicht bereite Konten stehen mit ihrem Zustand in der Liste und sind nicht wählbar. Mit Codex oder Gemini verschwindet das Feld.
7. `#startdialog-limit`: Das Standardkonto des Ordners ist am Limit. Es bleibt vorbelegt („Kunde · Limit bis 14:00“), und „Starten“ ist gesperrt. Minimap weicht nicht auf ein anderes Konto aus (Q3).

Das Panel **Prototyp** unten rechts (gestrichelt, nicht Teil der App) hat Zustände, Randfälle, Lastdaten, System, Sprache und das Protokoll. Jede Änderung, die Minimap schreiben würde, steht dort unter einem vorläufigen Namen (`accounts.add`, `accounts.rename`, `accounts.remove`, `accounts.create-folder`, `accounts.sign-in`, `accounts.sign-out`, `provider-settings.default-account`). Einen Vertrag für Konten gibt es noch nicht (Ticket 02).

## Hash-Links

| Hash | Was |
|---|---|
| `#liste` | Anbieter › Konten (Vorgabe) |
| `#zustaende` | alle fünf Kontozustände: angemeldet, abgemeldet, Limit bis 14:00, nicht erreichbar, gleiches Konto wie „Arbeit“; dazu ein Konto mit API-Zugang, angemeldet und ohne Kontingent |
| `#hinzufuegen` | „Konto hinzufügen“ mit dem Namen „Labor“ |
| `#ordner-anlegen` | Hinzufügen: Rückfrage, ob `~/.claude-labor` leer angelegt wird |
| `#umbenennen` | „Kunde“ umbenennen |
| `#name-vergeben` | Umbenennen in „privat“: Name vergeben |
| `#entfernen` | „Kunde“ entfernen: Rückfrage |
| `#entfernen-abgelehnt` | „Arbeit“ entfernen: zwei Sessions laufen |
| `#anmelden` | „Alt“ meldet sich im Terminal an |
| `#startdialog` | Startdialog mit Kontowahl |
| `#startdialog-limit` | Startdialog, Standardkonto am Limit, „Starten“ gesperrt |
| `&ein-konto` | nur ein Claude-Konto: kein Standardkonto, keine Kontowahl im Startdialog |
| `&lange-namen` | lange Namen und ein langer Ordner |
| `&ohne-kontingent` | keine Kontingentdaten |
| `&last` | neun Claude-Konten mehr (zwölf in einer Liste) |
| `&lang=en`, `&host=win32` | Sprache, System |
| `&panel` | öffnet das Panel |

## Echt und erfunden

- **Echt:** Fenster, Seite Einstellungen mit Gliederung, Kopf und Zeilen (`SettingsRow.vue`, `settings-page.css`), Startdialog (`NewSessionDialog.vue`), Tokens, Knöpfe, die Wörter der Kontingentfenster, „Abbrechen“ und die Namen der Anbieter aus dem Katalog.
- **Entwurf** (zieht beim Bau nach `src/`): `SettingsAccounts.vue`, `AccountRow.vue`, `AccountAdd.vue` (Ticket 06), `AccountChoice.vue` (Ticket 08), die reine Logik `woerter.ts` und die Texte `texte.ts` (in den Katalog, de und en).
- **Erfunden:** alle Konten, Ordner, Zahlen und Zeiten (`daten.ts`). Keine E-Mail-Adresse, nirgends.
- **Nur im Clickdummy:** `Fenster.vue` hängt „Konten“ per Teleport als Unterpunkt in die Gliederung und legt den Abschnitt über „Verbindungen und Diagnose“, das darunter stehen bleibt. Im schmalen Fenster ohne Gliederung fehlt „Konten“ im Auswahlfeld über dem Titel. „Starten“ sperrt der Rahmen über das DOM; beim Bau tut es `startBlocked`. Der Browser hat kein Terminal: „Anmelden …“ ist nachgestellt.

## Abgenommen

Am 20. Dezember 2026 abgenommen. Die Fragen der Sichtung sind im [Entwurf](../../specs/konten.md) entschieden:

- **C1:** Der Codex-Chat meldet sich nur noch in der Kontenliste an und ab. „Verbindungen und Diagnose“ behält nur die Prüfung der Verbindung (Ticket 11).
- **C2:** Das Standardkonto bleibt unter der Liste der Claude-Konten, wie hier gezeigt (Ticket 06).
- **C3:** Im Startdialog steht die Kontowahl unter der Statuszeile von Anbieter und Art. Hier steht sie noch darüber, weil der Rahmen sie in die Zeile von Anbieter und Art hängt (Ticket 08).
