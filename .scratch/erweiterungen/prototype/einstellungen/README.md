# Clickdummy: Einstellungen mit Erweiterungen (erweiterungen/06)

Das echte Fenster der App (`App.vue`, Umgebung „Nordlicht“ aus den Beispieldaten von `npm run dev:web`) mit der echten Seite Einstellungen. Neu sind die Gruppe **Erweiterungen** am Ende der Seite, die **Vertrauensfrage** je Ordner, die **leise Meldung** nach einem Absturz, der **abgesicherte Start** und der **Entwicklermodus**. Grundlage: [Spec](../../spec.md) Q7, Q11, Q13, Q16, Q18, Q19, Q22, Q23, Q25, Q36 und der Nachtrag nach Spike 02 (Systemmonitor, Inbox, Canvas, Worktrees schaltbar).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- erweiterungen/einstellungen`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- erweiterungen/einstellungen` schreibt `dist/clickdummy.html` (nicht im Repo, rund 26 MB). Öffnet über `file:///…/dist/clickdummy.html#liste`.

## Durchklicken

1. `#liste`: Die Seite Einstellungen springt zur Gruppe „Erweiterungen“. Je Ort ein Abschnitt: **Eingebaut** (Schalter für die vier optionalen, darunter eine Zeile „Immer an“ für die festen Kernteile), **Für alle Ordner** (Nutzerdaten), **Aus diesem Ordner** (`.minimap/extensions/`). Je Zeile Schalter mit Namen, Kennung · Version, Status als Wort, bei Bedarf „Einstellungen“.
2. Ein Schalter schaltet ohne Neustart (Q11); im Panel unten steht, was geschrieben würde. Ein Fehlschlag gilt nach dem Einschalten als neu versucht.
3. „Einstellungen“ klappt die Felder aus dem Schema der Erweiterung auf (Q18): Auswahl, Zahl, Text, Häkchen. „GitHub status“ hat nur englische Texte; sie stehen mit `lang="en"` (Q19).
4. `#vertrauen`: Beim Öffnen des Ordners fragt der Dialog nach den Erweiterungen des Ordners. Der Fokus steht auf „Nicht starten“, Esc und ✕ zählen als Nein. Danach stehen sie in der Liste als „nicht vertraut“, und „Vertrauen…“ im Abschnitt öffnet die Frage erneut. Nach „Vertrauen und starten“ wird daraus „Vertrauen zurücknehmen“ (Ticket 11).
5. `#vertrauen-erneut`: nach einer Änderung; der Titel sagt „Geänderte Erweiterungen“, je Zeile „neu“ oder „geändert“, nur die betroffenen stehen da.
6. `#abgestuerzt`: Nach dem zweiten Absturz ist „Kosten“ abgeschaltet; die Meldung kommt über den echten Weg der Hinweise des Hauptprozesses in den Stapel unten rechts (ruhig, ohne Farbe). In der Liste steht „fehlgeschlagen · abgestürzt“.
7. `#abgesichert`: der Start über Menü Hilfe → „Ohne Erweiterungen neu starten“ oder `--safe-mode`. Ein Hinweis meldet ihn einmal; oben in der Gruppe steht „Abgesicherter Start“ mit „Normal neu starten“, Nutzer-Erweiterungen stehen ohne Schalter auf „aus“.
8. `#entwickler`: Entwicklermodus an, mit Entwicklungsordner (Q36) und „Neu laden“ an jeder Nutzer-Erweiterung (Q25).

## Hash-Links

| Hash | Was |
|---|---|
| `#liste` | Einstellungen › Erweiterungen (Vorgabe) |
| `#einstellungen` | dazu die Einstellungen von „Kosten“ aufgeklappt |
| `#vertrauen` | Vertrauensfrage beim ersten Öffnen |
| `#vertrauen-erneut` | Vertrauensfrage nach einer Änderung |
| `#abgestuerzt` | leise Meldung nach dem Absturz, Raster dahinter |
| `#abgesichert` | abgesicherter Start |
| `#entwickler` | Entwicklermodus |
| `&nur-eingebaut` | Randfall: keine Nutzer-Erweiterungen |
| `&jeder-grund` | Randfall: abgestürzt, lädt nicht, zu neu, braucht, nicht vertraut auf einmal |
| `&lange-namen` | Randfall: sehr lange Namen, Kennungen und Abhängigkeiten |
| `&last` | Lastdaten: acht für alle Ordner, zwölf im Ordner |
| `&lang=en`, `&host=win32` | Englisch, Windows |
| `&panel` | öffnet das Panel „Prototyp“ |

## Was echt ist, was erfunden

- **Echt:** Fenster, Seite Einstellungen mit ihren vier Gruppen, Stile (`settings.css`, `dialogs.css`, Felder), `ModalDialog`, `AppIcon`, der Hinweisstapel (`OperationStack` über `receiveNotice`), die Navigation (`useSidebarActions`).
- **Seit 07 in `src/`:** `SettingsExtensions.vue`, `ExtensionRow.vue`, `ExtensionSettingsFields.vue` (unter `src/renderer/src/components/extensions/`), `extension-view.ts` (unter `src/renderer/src/extensions/`), die Texte im Katalog `src/shared/i18n/*/extensions.ts` (`t.extensions`, der Name der Gruppe `t.settingsPage.groups.extensions`). Der Clickdummy importiert sie von dort.
- **Seit 11 in `src/`:** `ExtensionTrustDialog.vue` (Vertrauensfrage), jetzt `src/renderer/src/components/extensions/`.
- **Nur Clickdummy:** `Einstellungen.vue` (Rahmen), `zustaende.ts`, `daten.ts` (mit dem, was in der App der Host tut: Schalten, Vertrauen, Rücknahme). Die Erweiterungen sind erfunden; einen Vertrag für sie gibt es noch nicht (03, 07), darum kommen sie nicht über den falschen Transport. Die Kanäle im Protokoll (`extensions.set-enabled`, `extensions.set-setting`, `extensions.trust`, `extensions.revoke-trust`, `extensions.reload`, `app.restart`) sind Vorschläge.

## Abweichungen zur App

- Die Gruppe steht seit 07 in `SETTINGS_GROUPS`; ihre echte Liste zeigt nur die Kern-Erweiterungen. Der Rahmen hängt darum die Liste mit den erfundenen Daten per Teleport in die Gruppe und blendet die echte aus.
- Das native Menü fehlt im Browser: Der Eintrag „Ohne Erweiterungen neu starten“ ist nur der Zustand `#abgesichert`.
- Ein Wechsel des Zustands setzt die Liste auf die Daten des Zustands zurück; Schalter und Vertrauen gelten nur bis dahin.
- Der Knopf „Prototyp“ unten rechts gehört nicht zur App und kann bei schmalen Fenstern den Hinweisstapel verdecken.
