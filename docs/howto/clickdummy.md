# Clickdummy mit der Werkbank

Ein Clickdummy ist ein Vue-Einstieg unter `.scratch/<bereich>/prototype/<thema>/`, der die echten Komponenten, Stores, Texte und Stile der App zusammensetzt, mit dem falschen Transport und den Beispieldaten aus `tests/web/` (wie `npm run dev:web`). Kein Produktfeature: Nichts davon landet in `src/` oder im Paket. Plan: `.scratch/user-interface/specs/clickdummy-werkbank.md`; der Skill `ui-clickdummy` (`.claude/skills/ui-clickdummy/SKILL.md`) beschreibt, wie man mit dem Nutzer in Runden daran arbeitet. Grenze zu `src/` und Typprüfung: [Architektur](../architecture.md#clickdummy-werkbank).

Vorbild ist der Pilot `.scratch/hotkeys-anzeigen/prototype/uebersicht/` (`main.ts`, `Uebersicht.vue`, `zustaende.ts`, README); das kleinste Beispiel liegt unter `scripts/clickdummy/beispiel/`. Die alten Clickdummies als einzelne `clickdummy.html` bleiben, wie sie sind, und werden nicht migriert (Entscheidung 9 des Plans).

## Dateien in dieser Reihenfolge

1. `.scratch/<bereich>/prototype/<thema>/main.ts`: ruft `mountClickdummy` aus `@clickdummy/kit` (`scripts/clickdummy/kit.ts`) auf:

   ```ts
   await mountClickdummy({
     root: () => import('./Entwurf.vue'), // Komponenten nur hierüber, nie im Einstieg importieren
     data, // eigene Antworten, ergänzt die Beispieldaten
     loadData, // zweiter Datensatz für Last, über #last
     states, // benannte Zustände; der erste gilt ohne Hash
     edgeCases, // Randfälle mit Schalter im Panel
     host: 'darwin', // System der App ohne host= im Hash
     language: 'de',
     hint // wie man durchklickt, oben im Panel
   })
   ```

   Die Reihenfolge zählt: `src/renderer/src/app/api.ts` liest `window.minimap` beim Laden. Das Kit setzt es, bevor es `root` lädt; ein Import im Einstieg liefe davor.
2. Der Entwurf als `.vue` neben `main.ts`. `root` ist die Seite oder Komponente, um die es geht, mit dem neuen Entwurf darin; Stile, Tokens, Texte und die echten Komponenten, die sie nutzt, kommen mit. Das ganze Fenster (`import App from '@src/renderer/src/App.vue'`) nur, wenn die Frage das Fenster selbst betrifft (Wechsel zwischen Bereichen, Seitenleiste, Rahmen); dann mit `--app` bauen (siehe Ansehen). Aliase wie in der App: `@src/…`, `@clickdummy/…`, `@tests/…`; Texte aus dem Katalog `src/shared/i18n/`, CSS aus den Stilen der App, nichts kopiert. Den Zustand liest und wechselt der Entwurf mit `useClickdummy()` (`state`, `isOn(randfall)`, `load`), etwa mit `watch(state, …)`, das den Dialog öffnet.
3. `zustaende.ts` (oder in `main.ts`): `states` als `{ name: 'Beschriftung' }`, `edgeCases` als `{ name: { label, data } }`, `hint`. Daten ändern Antworten mit `sample.answer(contract.<bereich>.<eintrag>, () => …)`; `sample.emit` löst ein Ereignis aus. Lastdaten (viele Einträge, eine Gruppe mit zwölf) von Anfang an anlegen, weil Größenprobleme erst mit vielen Einträgen auffallen.
4. `README.md` im Ordner: wie man durchklickt, was echt und was erfunden ist, die Hash-Links, Abweichungen zur App. Vom Ticket unter `## Comments` verlinken.

## Ansehen

- Mit Neuladen: `npm run clickdummy -- <bereich>/<thema>`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie; 5173 und 5174 gehören der Dev-App und `dev:web`). `npm run clickdummy -- beispiel` startet das Beispiel.
- Ohne Server: `npm run clickdummy:build -- <bereich>/<thema>` schreibt `dist/clickdummy.html` in den Ordner des Clickdummys (nicht im Repo, eine Datei mit allem darin). Sie öffnet über `file:///…/dist/clickdummy.html#<zustand>`. Der Build nennt Größe, Bauzeit und die größten Teile und scheitert über dem Budget: 4 MB, mit `--app` (das ganze Fenster als `root`) 8 MB. Dann nennt er die Ketten der Importe, über die die größten Teile hereinkommen; dort schneiden (kleinere Komponente als `root`, Daten statt der Komponente, die Terminal, Editor oder Graph mitbringt), das Budget nicht anheben. Ein Ausschnitt ist rund 1 MB groß und in etwa 10 s gebaut, das ganze Fenster rund 5 MB in 30 bis 50 s.
- Klein hält die Datei der Build selbst: Das Skript liegt gepackt darin (gzip, beim Öffnen entpackt), Schriften nur als woff2, und Shiki färbt nur die Sprachen aus `scripts/clickdummy/scoped-deps.ts`; andere stehen ohne Farben da (`scripts/clickdummy/single-file.ts`, `size-report.ts`, `budget.ts`).
- Bilder: `impeccable shot "file:///…/dist/clickdummy.html#<zustand>" --viewport 1280x900,1030x900,700x900 --out <ordner>`. Ohne System-Chrome `IMPECCABLE_BROWSER` auf das Chromium von Playwright setzen (nach `npx playwright install chromium`, unter `~/.cache/ms-playwright/`).
- Bilder in einer Cloud-Session von Claude Code: `impeccable shot` startet dort nicht, weil die Session als root läuft. Das Playwright des Projekts nimmt mit genanntem Pfad den vorinstallierten Browser `/opt/pw-browsers/chromium`; nichts installieren. Das Bild liegt danach unter `artifacts/tmp/`, bei einem Zustand mit Schrägstrich in einem Unterordner:

  ```sh
  mkdir -p artifacts/tmp && node -e "
  const { chromium } = require('@playwright/test')
  const [html, state, width] = process.argv.slice(1)
  chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).then(async (browser) => {
    const page = await browser.newPage({ viewport: { width: Number(width), height: 900 } })
    await page.goto('file://' + require('path').resolve(html) + '#' + state, { waitUntil: 'networkidle' })
    await page.screenshot({ path: 'artifacts/tmp/' + state + '-' + width + '.png' })
    await browser.close()
  })" .scratch/<bereich>/prototype/<thema>/dist/clickdummy.html <zustand> 1280
  ```
- Die CI baut den Piloten statisch (`npm run test:web` tut es vor dem Rauchtest), damit auffällt, wenn eine Änderung an Komponenten die Werkbank bricht.

## Hash-Links

Teile mit `&` getrennt, in beliebiger Reihenfolge, etwa `#offen&startseite&host=win32&lang=en&panel`:

| Teil | Was |
|---|---|
| `<zustand>` | ein angemeldeter Zustand; wechselt ohne Neuladen |
| `<randfall>` | ein angemeldeter Randfall; lädt neu |
| `last` | die Lastdaten (`loadData`); lädt neu |
| `host=darwin\|win32\|linux`, `lang=de\|en` | System und Sprache der App; laden neu |
| `panel` | öffnet das Panel „Prototyp“ |

## Panel „Prototyp“

Das Kit hängt es neben die App (Knopf unten rechts, gestrichelt, nicht Teil der App; bei schmalen Fenstern kann er Inhalt verdecken, siehe user-interface/19). Es zeigt die Zustände, Schalter für Randfälle, Lastdaten, System und Sprache, „Zurücksetzen“ (leert localStorage und Protokoll), den `hint` und das Protokoll der Schreibzugriffe: jede Anfrage, die etwas schreiben würde, mit dem Eintrag des Vertrags. Es bleibt über einem modalen Dialog der App bedienbar. Kein eigenes Panel bauen; was fehlt (Aktionen als Knöpfe, user-interface/21), als Ticket melden.

## Was der Browser nicht hat

Kein natives Menü, keine echten Terminals, kein Hauptprozess. Der Entwurf bildet nur nach, was er braucht, als Zustand oder in der `.vue` (der Pilot fängt die Taste des Menüs selbst ab); Code der App ändert man dafür nicht. Das Kit führt nicht alles aus, was `src/renderer/src/main.ts` beim Start tut (user-interface/20).

## Beim Bau des Tickets

Der Entwurf zieht als `.vue` nach `src/renderer/src/components/<bereich>/` um, statt neu geschrieben zu werden: Texte in den Katalog (de und en), Logik in reine Module, Tests dazu, dann nach [Dialog](dialog.md) oder [Ansicht im Hauptbereich](ansicht-im-hauptbereich.md) einbinden. Der Clickdummy importiert danach die Komponente aus `src/`, und `src/` importiert nie aus `.scratch/` oder `scripts/clickdummy/`.

## Tests

- Das Kit hat Tests im Vitest-Projekt `clickdummy`: `NODE_ENV=test npx vitest run --project clickdummy` (`tests/unit/scripts/clickdummy/`). Ein Clickdummy selbst bekommt keine.
- `npm run typecheck` prüft Kit, Entwürfe und Einstiege über `tsconfig.web.json`.
- Die Grenze zu `src/`: `tests/lint/grenze-der-werkbank.test.ts`.
- Rauchtest im Browser: `npm run test:web` (baut den Piloten, `tests/web/`).

Dateien ohne Tests: 2 (`main.ts`, ein Entwurf), dazu `README.md` und bei Bedarf `zustaende.ts`.
