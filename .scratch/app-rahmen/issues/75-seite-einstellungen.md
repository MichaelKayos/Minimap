---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 75: Seite Einstellungen

**What to build:** Der Knopf „Einstellungen“ unten im Ribbon öffnet im Hauptbereich die Seite „Einstellungen“ mit den Gruppen Allgemein (Sprache, Automatisch speichern), Dokumente (Lesedarstellung, Lokale Historie, Freigaben externer Bilder) und Dieser Ordner (Verweise auf Inbox, Autopilot und Workflow). Solange sie steht, zeigt die Seitenleiste die Gliederung der Gruppen. Die Gruppe Anbieter baut 76.

**Type:** task

**Blocked by:** 65, 66

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 2, 6, 12, 15, 16 und 19 bis 27; Clickdummy D: Knopf `data-action="settings"` unten im Ribbon ([`clickdummy.html`](../prototype/seitenleiste/clickdummy.html)), dort ohne Ziel. Stand 2026-12-14:

- Die Seite selbst legt 65 an: Name `settings` in `simplePages` (`src/renderer/src/frame/pages.ts`), leere Komponente in `components/frame/MainPages.vue`, Knopf im Ribbon mit `aria-current="page"`. Dieses Ticket füllt sie. Rezept: `docs/howto/ansicht-im-hauptbereich.md`. `simplePages` tragen keine Angaben; ein Sprung zu einer Gruppe ist darum kein Teil der Seite im Verlauf.
- Die Kopfzeile der Seitenleiste baut 66 als eine Komponente für alle Bereiche (etwa `components/frame/SidebarHeading.vue`), bündig 16 px vom Rand (Entscheidung 6).
- Die Einstellungen der App stehen in einer Liste: `SETTINGS` in `src/shared/settings.ts` (app-rahmen/50), gespeichert in `userData/settings.json`, geändert über `useSettingsStore` (`settings.set(key, value)`) oder im Hauptprozess über `settings.set`.
- **Sprache:** Nur das Menü ändert sie (`src/main/menu/menu.ts`, `actions.setLanguage` = `language.setLanguageSetting` aus `src/main/i18n/index.ts`). `setLanguageSetting` schreibt `language`, setzt die Sprache im Hauptprozess und meldet sie; darauf baut `menu.ts` das Menü neu und sendet `appContract.languageChanged` an alle Fenster (`src/shared/contract/app.ts`). Der Renderer folgt über `use-follow-language.ts`. Ein `settings.set('language', …)` aus dem Renderer (`src/main/ipc/routes/settings.ts`, `settings.change`) ginge an `setLanguageSetting` vorbei: Menü und Sprache folgten nicht. Wörter: `i18n/*/language.ts` (`menu` „Sprache“, `system` „Wie das System“), `languageNames` in `src/shared/i18n/index.ts` (Deutsch, English).
- **Automatisch speichern:** Menü Datei (`'auto-save'` in `menu.ts`: `settings.set('autoSave', checked)`; Häkchen aus `menu-template.ts`, `checked: autoSave`). `settings.onSet` in `menu.ts` gleicht nur `sidebarCollapsed` ab (`syncSidebarMenuItem`), nicht `autoSave`. Wort: `menu.ts` im Katalog, `autoSave`.
- **Lesedarstellung:** Dialog hinter dem Knopf „Aa“ (`components/preview/ReaderButton.vue`): `markdownReader` (Thema, Schrift, Größe, Breite, Zeilenabstand, Metadaten) mit „Zurücksetzen“ (`readerDefaults()`), `markdownMode`, `markdownDoubleClick`, `markdownShortCode`, `markdownLinkPreview`, `markdownSelection`; jede Änderung schreibt sofort.
- **Lokale Historie:** „Aufbewahrung auf diesem Gerät“ in `components/preview/DocumentHistory.vue`: Formular mit `enabled`, `days` (1–3650), `perFile` (1–500), `mib` (1–4096) und „Übernehmen“ (`labels.apply`), Wörter in `files.history`. Es kopiert `markdownHistory` beim Öffnen einmal in `policy` und folgt danach keiner Änderung von außen.
- **Externe Bilder:** `markdownImageAccess` ist je Ordner (`perFolder` in `settings.ts`) eine Liste Host → `allow` oder `block`. Gesetzt in `components/preview/ExternalImage.vue` (`remember`): ohne Entscheidung fällt der Host weg, ein leerer Ordner fällt ganz weg. Der Hauptprozess liest die Liste bei jedem Bild (`src/main/ipc/routes/preview.ts`).
- **Projektbezogene Einstellungen:** Inbox: Reiter „Einstellungen“ der Seite Inbox (`components/agent-inbox/InboxView.vue`, `memory.configure({ tab: 'settings' })`, Wörter `i18n/*/inbox-view.ts`, `inbox-delivery.ts` „Inbox-Einstellungen“). Autopilot: Dialog `components/dialogs/AutopilotDialog.vue` (`{ kind: 'autopilot' }` in `stores/dialogs.ts`), Reiter `tickets` und `settings` (`autopilot/autopilot-dialog.ts`); er öffnet heute immer auf `tickets`. Workflow: „Workflow konfigurieren“ in `components/workflow/FeatureBacklogHeader.vue` (`workflowDialogs.show({ kind: 'config' })`, nur mit `board.config`); der Dialog hängt in `components/workflow/WorkflowView.vue`, Wörter `i18n/*/workflow/settings.ts`.
- **Gehe zu und Suche:** 64 legt die „Gehe zu“-Befehle ohne Kürzel an (`go(…)` in `src/shared/app-menu-commands.ts`, Titel aus `menu.go` im Katalog). Die Suche findet die Befehle des Registers (`src/renderer/src/search/sources/actions.ts`, Symbol aus `ICONS`, sonst `arrow`).

### Die Schlüssel in `SETTINGS`

| Schlüssel | Heute geändert in | Auf der Seite |
|---|---|---|
| `language` | Menü Ansicht › Sprache | Allgemein |
| `autoSave` | Menü Datei › Automatisch speichern | Allgemein |
| `markdownReader`, `markdownMode`, `markdownDoubleClick`, `markdownShortCode`, `markdownLinkPreview`, `markdownSelection` | Dialog „Lesedarstellung“ (`ReaderButton.vue`) | Dokumente |
| `markdownHistory` | „Lokale Historie“ (`DocumentHistory.vue`) | Dokumente |
| `markdownImageAccess` | je Bild „Erlauben“ oder „Blockieren“ (`ExternalImage.vue`) | Dokumente, Liste des geöffneten Ordners (Entscheidung 23) |
| `providerActions` | Dialog „Anbieter“ (`ProviderDefaults.vue`) | Anbieter (76) |
| `preferredSessionKind` | folgt beim Speichern der Anbieter `primary.kind` | nein, abgeleitet |
| `sessionsLayout`, `workflowLayout`, `workflowLibraryLayout`, `workflowOpenOnly` | Umschalter auf Sessions, Board und Bibliothek | nein, Zustand der Seite (Entscheidung 22) |
| `markdownShare`, `markdownPositions`, `markdownFolds` | Teiler, Leseposition, gefaltete Abschnitte | nein, Zustand |
| `sidebarWidth`, `rightSidebarWidth`, `sidebarCollapsed`, `sidebarTabs` | Ziehen, Einklappen, gewählter Bereich | nein, Zustand |
| `ribbonExpanded` (65), `sessionTreeGrouping` (73) | Ribbon, Menü Filtern | nein, Zustand |
| `nativeCompanions`, `backlogCollapsed`, `sessionTreeCollapsed` | Ansichten je Ordner | nein, Zustand |
| `recentSessionTemplates`, `workflowTicketSession`, `workflowBugSession` | letzte Wahl in Dialogen | nein, Zustand |
| `setupHintDismissed`, `setupOffered`, `setupAutoOffer` | Hinweis „Projekt einrichten“; `setupAutoOffer` laut Schema „Kein Menü“ | nein |

## Was gebaut wird

1. **Seite „Einstellungen“** in der Komponente, die 65 angelegt hat: `h1` „Einstellungen“, darunter je Gruppe ein Abschnitt mit `h2` und fester ID, in dieser Reihenfolge: Allgemein (`general`), Dokumente (`documents`), Dieser Ordner (`folder`). Die Gruppe Anbieter (`providers`) setzt 76 zwischen Dokumente und Dieser Ordner; die Liste der Gruppen steht an einer Stelle, aus der Seite und Gliederung lesen. Die Gruppen Allgemein und Dokumente gelten für alle Ordner; die Liste der Bilder und Dieser Ordner gelten für den geöffneten Ordner (Entscheidung 25). Teilt sich die Seite in Unterkomponenten (etwa je Gruppe eine unter `components/settings/`), bleibt jede unter `max-lines`.
2. **Sprung zu einer Gruppe:** eine Funktion (etwa `openSettings(group?)` in einem Composable oder Store) öffnet die Seite über `navigate({ type: 'page', kind: 'settings' })` und rollt zur Gruppe; deren `h2` bekommt den Fokus statt des `h1`. Ohne Gruppe gilt der Fokus auf `h1` wie bei jeder Seite in `MainPages.vue`. Der Sprung ist kein eigener Schritt für Zurück und Vor. 76 nutzt ihn mit `providers`.
3. **Allgemein:**
   - Sprache: Auswahl Wie das System, Deutsch, English (Wörter oben). Neuer Weg vom Renderer zum Hauptprozess, etwa `setLanguage` im Vertrag `app` (`src/shared/contract/app.ts`, Route in `src/main/ipc/routes/app.ts`, Rezept `docs/howto/anfrage-oder-ereignis.md`), der `language.setLanguageSetting` aufruft; Menü und alle Fenster folgen so wie bei der Wahl im Menü. Die Seite zeigt den Wert von `settings.values.language` und folgt einer Wahl im Menü.
   - Automatisch speichern: Schalter, `settings.set('autoSave', …)`. `settings.onSet` in `menu.ts` gleicht dafür auch das Häkchen „Automatisch speichern“ ab, wie `sidebarCollapsed`.
4. **Dokumente:**
   - Die Felder des Dialogs „Lesedarstellung“ mit denselben Wörtern, Grenzen und „Zurücksetzen“. Beide Stellen nutzen dieselbe Logik (etwa die Felder aus `ReaderButton.vue` in eine gemeinsame Komponente ziehen), statt sie zu kopieren (fallow, Duplikate).
   - Die Aufbewahrung der Lokalen Historie mit denselben Feldern, Grenzen und „Übernehmen“ wie in `DocumentHistory.vue`, auch hier eine gemeinsame Komponente. Das Formular folgt einem von außen geänderten `markdownHistory`, solange es keine ungespeicherte Eingabe hat; das gilt dann auch für `DocumentHistory.vue` (Entscheidung 21: beide Wege folgen einander).
   - Externe Bilder (Entscheidung 23): je Host des geöffneten Ordners eine Zeile mit Host, Zustand als Wort („Erlaubt“ oder „Blockiert“) und „Entfernen“. Entfernen löscht den Host wie `remember(undefined)` in `ExternalImage.vue`; der letzte Host nimmt den Ordner aus `markdownImageAccess`. Die Logik zum Entfernen steht an einer Stelle, die beide nutzen. Ohne Einträge steht ein kurzer Leertext ohne Hinweissatz (etwa „Keine Freigaben“). Ein danach geladenes Bild fragt wieder.
5. **Dieser Ordner** (Entscheidung 24): drei Links, die Felder bleiben, wo sie sind:
   - „Inbox-Einstellungen“: Seite Inbox mit Reiter Einstellungen (`memory.configure({ tab: 'settings' })`).
   - Autopilot: öffnet `AutopilotDialog.vue` auf dem Reiter `settings`; dafür bekommt `{ kind: 'autopilot' }` in `stores/dialogs.ts` einen Reiter als Angabe, ohne Angabe wie heute `tickets`.
   - „Workflow konfigurieren“: Seite Feature Backlog, dann der Dialog wie in `FeatureBacklogHeader.vue`, sobald `board.config` geladen ist.
6. **Seitenleiste** (Entscheidung 26): Solange die Seite steht, zeigt die Seitenleiste statt des Inhalts des gewählten Bereichs eine Kopfzeile „Einstellungen“ (Komponente aus 66, Name als Text, keine Aktionen, 16 px-Linie) und darunter die Gliederung: je Gruppe ein Link, der wie Punkt 2 springt. Die Gruppe im sichtbaren Teil der Seite trägt `aria-current="location"` (Beobachtung beim Rollen, etwa `IntersectionObserver`). Der gewählte Bereich behält im Ribbon `aria-current="true"` und bleibt in `sidebarTabs` gemerkt; verlässt der Nutzer die Seite, zeigt die Seitenleiste wieder dessen Inhalt. Ein Klick im Ribbon auf einen Bereich, auch den gewählten, verlässt die Seite und zeigt den Bereich, ohne die Seitenleiste einzuklappen (Vorgabe des Leiters, die Antworten sagen dazu nichts). Das ersetzt in 65 Punkt 4 den Satz, dass der gewählte Bereich seine Seitenleiste behält; der Test dazu aus 65 wird angepasst. Im schmalen Fenster steht die Gliederung in der Schublade wie jeder Inhalt (68).
7. **Gehe zu und Suche** (Entscheidung 27, Vorgabe des Leiters): Befehl `go-settings` unter „Gehe zu“ ohne Kürzel, Titel „Einstellungen“ in `menu.go` (de und en); die Suche findet ihn, mit Symbol `settings` in `ICONS` von `search/sources/actions.ts`.
8. Keine Zeile aus den Zeilen „nein“ der Tabelle; keine erklärenden Hinweissätze. Dialog „Lesedarstellung“, „Lokale Historie“ und die Menüpunkte bleiben (Entscheidung 21).
9. **Doku:** `docs/user-flows.md` (Seite Einstellungen, Tastentabelle unverändert ohne Kürzel), `GLOSSARY.md`, falls ein Begriff dazukommt.

## Abnahmekriterien

- [x] Die Seite zeigt Allgemein, Dokumente und Dieser Ordner mit den Einstellungen aus „Was gebaut wird“ und keinen Schlüssel aus den Zeilen „nein“ der Tabelle (Unit-Test der Komponente)
- [x] Sprache auf der Seite geht über `setLanguageSetting`: Menü wird neu gebaut, `languageChanged` geht an alle Fenster, die Seite folgt einer Wahl im Menü (Unit-Test der Route und der Komponente)
- [x] Automatisch speichern auf der Seite setzt `autoSave`, das Häkchen im Menü folgt; eine Wahl im Menü zeigt die Seite (Unit-Test der Komponente, Test von `menu.ts` im Hauptprozess für `settings.onSet('autoSave')`)
- [x] Eine Änderung in Dokumente wirkt wie dieselbe Änderung im Dialog „Lesedarstellung“ oder in „Lokale Historie“ und bleibt über einen Neustart; beide Stellen nutzen dieselbe Komponente; `DocumentHistory.vue` folgt einem auf der Seite geänderten `markdownHistory` (Unit-Tests)
- [x] Die Liste der Bilder zeigt die Hosts des geöffneten Ordners mit „Erlaubt“ oder „Blockiert“; „Entfernen“ löscht den Host, der letzte den Ordner aus `markdownImageAccess`; ohne Einträge der Leertext (Unit-Test)
- [x] Die drei Links in Dieser Ordner öffnen Inbox auf dem Reiter Einstellungen, den Autopiloten auf dem Reiter `settings` und „Workflow konfigurieren“; der Autopilot ohne Angabe öffnet weiter auf `tickets` (Unit-Tests, bestehende Tests von `AutopilotDialog.vue` grün)
- [x] Ein Sprung zu einer Gruppe rollt zu ihr und setzt den Fokus auf ihr `h2`; ohne Gruppe bekommt das `h1` den Fokus; Zurück und Vor kennen nur die Seite (Unit-Test, `tests/unit/renderer/src/frame/pages.test.ts`)
- [x] Solange die Seite steht, zeigt die Seitenleiste Kopfzeile „Einstellungen“ und die Gliederung; die sichtbare Gruppe trägt `aria-current="location"`; nach Verlassen der Seite zeigt die Seitenleiste wieder den gewählten Bereich, der Ribbon-Knopf des Bereichs behält `aria-current="true"` (Unit-Test, angepasster Test aus 65)
- [x] „Gehe zu“ hat „Einstellungen“ ohne Kürzel; die Suche findet den Befehl unter seinem Titel mit Symbol `settings` (Unit-Test von `app-menu-commands` und `search/sources/actions.ts`, bestehende Tests des Menüs grün)
- [ ] Tastatur: Tab erreicht jedes Feld der Seite und jeden Link der Gliederung ohne Falle; Enter auf einem Link der Gliederung springt zur Gruppe (Unit-Test der Rollen und Attribute)
- [x] Alle Texte aus dem Katalog de und en, vorhandene Wörter wiederverwendet (`language.menu`, `menu` `autoSave`, die Wörter von `ReaderButton.vue` und `files.history`, `markdown-history.ts` `title`, `inbox-delivery.ts` „Inbox-Einstellungen“, `workflow/settings.ts` „Workflow konfigurieren“)
- [x] E2E in der Stufe `sprache` (`tests/e2e/sprache/`, läuft ohne `MINIMAP_LANGUAGE`; die Stufe `fake` nagelt die Sprache fest): Einstellungen im Ribbon öffnen, Sprache auf English stellen, Oberfläche und Häkchen im Menü folgen, nach Neustart gilt English
- [x] E2E in `tests/e2e/fake/`: Einstellungen über „Gehe zu“ öffnen, per Gliederung zu Dokumente springen, Automatisch speichern umschalten, das Häkchen im Menü folgt
- [x] `docs/user-flows.md` beschreibt die Seite
- [x] `npm run check` und `npm run quality:change` grün

## Comments

- 2026-12-14: Die Vorgaben des Leiters zur Seite Einstellungen sind vom Produktverantwortlichen bestätigt, siehe Entscheidung 28 der Spezifikation.
- 2026-12-14: gebaut in Welle 4 auf `feature/app-rahmen-seitenleiste` (aed31636f, 7d4d93375, 459330a96, 9bf375b53, a9bb547a9), Prüfung am Ende. E2E 22g und sprache/einstellungen geschrieben, lokal nicht gelaufen (Speicher); Tastatur von Hand prüfen.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege. Offen: Gliederung ist eine Liste mit einem Tabstopp (Pfeiltasten), keine Links; Tab erreicht nicht jeden Eintrag (Review P2-S5, berührt die gemeinsamen Zeilenstile).
