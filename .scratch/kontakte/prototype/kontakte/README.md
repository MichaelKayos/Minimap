# Clickdummy Kontakte (kontakte/01)

Kontaktliste und Kontaktkarte auf der Inbox-Seite, „Mein Profil“ in den Einstellungen, „Als Kontakt im Projekt anlegen“ mit Vorschau und Kontakte im Chat. Gebaut mit der Clickdummy-Werkbank aus den echten Komponenten der App ([Rezept](../../../../docs/howto/clickdummy.md)). Plan: [spec.md](../../spec.md), Ticket: [01](../../issues/01-clickdummy-kontakte.md).

- Mit Neuladen: `npm run clickdummy -- kontakte/kontakte`, dann die Adresse aus der Ausgabe.
- Ohne Server: `npm run clickdummy:build -- kontakte/kontakte` schreibt `dist/clickdummy.html` (rund 27 MB, nicht im Repository), dann `file:///…/dist/clickdummy.html#<zustand>`.

## Durchklicken

1. **Inbox › Kontakte** (`#liste`): Reiter „Kontakte“ zwischen „Agenten“ und „Einstellungen“. Personen vor Agenten, der eigene Kontakt zuerst mit „Ich“. Zustände als Wort: *fehlerhaft* (tom-weber, Frontmatter nicht lesbar), *verwaist* (Planer, Profil `planer` fehlt), *doppelt* (Reviewer (alt), zweiter Agentenkontakt für `reviewer`). Suche über Name, ID, Rolle, E-Mail und Agent; Auswahl Alle, Person, Agent. Über der Tabelle eine leise Zeile „1 fehlerhaft · 1 verwaist · 1 doppelt“ (mit `&last` „2 fehlerhaft · …“): Jedes Wort filtert die Liste, ein zweiter Klick hebt den Filter auf; die Reihenfolge bleibt. Ohne Probleme (`&leer`) keine Zeile.
2. **Karte** per Klick auf eine Zeile: Person mit Agent (`#karte-person`, Mara Schulz → Reviewer), Agent (`#karte-agent`, Assistent, „Verbunden mit“ Luis Mendez), unlesbare Datei (`#karte-fehlerhaft`, nur Editor und Löschen). „Agentenprofil öffnen“ steht beim Agenten und öffnet das echte Agentenprofil im Reiter Agenten.
3. **Anlegen und Bearbeiten** (`#anlegen`, `#bearbeiten`): Der Kurzname folgt dem Namen; „Jonas Berg“ zeigt *vergeben*, ein ungültiger Kurzname den Grund. Speichern schreibt ins Protokoll und öffnet die Karte.
4. **Löschen** (`#loeschen`): Rückfrage der App (`ConfirmDialog`) mit „Die Git-Historie bleibt.“
5. **Mein Profil** (`#profil`): eine eigene Gruppe, die erste der Gliederung in den Einstellungen, mit eigener Seite „Mein Profil · Alle Ordner“. Ein Klick auf eine andere Gruppe verlässt sie. Die Zeile „In diesem Ordner“ zeigt den Stand als Wort und genau eine Aktion:
   - verknüpft: „Kontakt öffnen“ (`#profil`)
   - ohne Kontakt: „Als Kontakt im Projekt anlegen“ (`#profil-neu`), Vorschau der Datei mit „Die Datei wird mit Git geteilt.“ (`#vorschau`)
   - passender Kontakt (gleiche ID oder E-Mail), keine Zuordnung: „Das bin ich“ (`#das-bin-ich`)
   - Abweichung (Rolle geändert): „weicht ab · Rolle“ und „Kontakt aktualisieren“ (`#abweichung`), Vorschau (`#abweichung-vorschau`)
6. **Chat** (`#chat`): Luis Mendez (Ich-Kontakt) schreibt mit Initialen, Rolle und Namen an Mara Schulz und den Assistenten. Unter der Nachricht „an Mara Schulz · offen“ (Zustellung an einen Menschen, kein Turn). Die Erwähnung „@Jonas Berg“ ist ein Link. Absender, Zustellung und Erwähnung öffnen die Kontaktkarte (`#chat-karte`). Die Zustellung bleibt offen, bis Mara im Chat antwortet; mit ihrer Antwort (`#chat-beantwortet`) steht dort „an Mara Schulz · beantwortet“ mit grünem Punkt wie „erledigt“ bei Agenten.

## Randfälle und Last

| Hash | Was |
|---|---|
| `&leer` | keine Kontakte: nur „Kontakt anlegen“ und „Als Kontakt im Projekt anlegen“ |
| `&ohne-ich` | keine Zuordnung auf diesem Rechner: kein „Ich“; die Liste bietet „Das bin ich · Luis Mendez“, weil ein Kontakt zum Profil passt (ohne passenden: „Als Kontakt im Projekt anlegen“) |
| `&lange-namen` | ein sehr langer Name, Rolle und E-Mail |
| `&last` | 93 Kontakte (84 weitere Personen und eine zweite unlesbare Datei, nina-kraus) |

Weitere Teile: `&host=win32|linux`, `&lang=en`, `&panel`.

## Was echt ist und was erfunden

- **Echt:** das ganze Fenster (`App.vue`), Inbox mit Reitern, Chat, Composer und Agentenverzeichnis, Seite Einstellungen mit `SettingsRow`, `ModalDialog`, `ConfirmDialog`, `InboxDataTable`, `MarkdownView`, die Texte des Katalogs.
- **Entwürfe für `src/`** (so geschrieben, dass sie umziehen können): `ContactMark.vue`, `ContactList.vue`, `ContactCard.vue`, `ContactEditDialog.vue`, `ContactFileDialog.vue`, `SettingsMyProfile.vue`, `InboxContactByline.vue`, `InboxContactDeliveries.vue`; reine Logik in `kontakte.ts` (nach `src/shared/contacts/`), neue Texte in `texte.ts` (nach `src/shared/i18n/<sprache>/contacts.ts`).
- **Nur im Rahmen** (`Kontakte.vue`): Die neuen Teile kommen per Teleport in die echte App, weil `src/` dafür noch keinen Platz hat. Beim Bau wird daraus:
  - der Reiter: ein Eintrag `contacts` in `inboxTabs` (06); der Rahmen kopiert dafür die Stile des Reiters;
  - „Mein Profil“: eine eigene Gruppe `profile` mit einem Abschnitt in `SETTINGS_GROUPS` (04); der Rahmen hängt den Eintrag in die Gliederung und blendet den echten Abschnitt aus;
  - Kopfzeile und Zustellung an Menschen: Teil von `InboxMessageRow.vue` und `InboxMessageDeliveries.vue` (07);
  - Erwähnungen: Der Rahmen wandelt `@<id>` vor dem Anzeigen in einen Verweis auf die Kontaktdatei (`linkMentions` aus `kontakte.ts`, aufgerufen in `daten.ts`); beim Bau macht das die Nachricht selbst (07).
- **Erfunden:** Kontakte, Profil, Zuordnung und Chat (`daten.ts`). Es gibt noch keinen Vertrag für Kontakte (02); Anlegen, Speichern, Löschen, „Das bin ich“, „Im Editor öffnen“ und „Neue Unterhaltung“ schreiben nichts, stehen aber im Protokoll des Panels. Die Kanäle sind Vorschläge.

## Abweichungen zur App, die bleiben

- Der Kopf des Chats nennt die Beteiligten noch mit ID („luis-mendez · mara-schulz“), die Liste der Chats und der Verweis einer Antwort („↪ luis-mendez, 10:02“) ebenso: Das ist der heutige Stand der echten Komponenten; 07 ändert es mit.
- „Neue Unterhaltung“ aus der Karte öffnet den echten Dialog ohne vorbelegten Empfänger; Personen stehen dort noch nicht zur Wahl (07).
- Strg+F im Reiter Kontakte kann das verborgene Suchfeld der Nachrichten treffen (beide melden sich als Suche der Inbox an).
- Ist die Gliederung nicht zu sehen (Seitenleiste eingeklappt, schmales Fenster), fehlt „Mein Profil“ in der Auswahl „Gruppe › Abschnitt“ oben auf der Seite; auch der Filter der Einstellungen findet die Felder des Profils noch nicht (04).
- Eigene Nachrichten des Ich-Kontakts zeigen „Antworten“: Die echte Zeile kennt nur `human:owner` als „ich“; 07 lässt auch `human:<eigene-id>` als „ich“ gelten.
