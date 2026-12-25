# Live-Prüfung der echten App

Unit- und Komponententests sehen keine Container Queries, keine Übergänge zwischen Zuständen und kein Timing. Die E2E-Suite sieht sie, braucht aber Minuten und kennt nur nachgebaute Sessions. Für die Frage „wie sieht das jetzt wirklich aus, und was passiert in welcher Reihenfolge?“ startet `npm run live` die Dev-App mit eigenem Profil und DevTools-Port. Danach bedient jeder Befehl die laufende App und kehrt sofort zurück.

## Wann

- Layout in schmalen Feldern, Container Queries, Überlappungen: `width`.
- Ein Übergang flackert oder springt, etwa beim Fortsetzen oder Starten einer Session: `film`, dazu Marken im Protokoll.
- Ein Bug lässt sich in Tests nicht nachstellen, oder ein Fix soll in der echten App belegt werden, bevor das Ticket in die Prüfspalte geht.

Nicht für dauerhafte Absicherung: Was sich als Fehler zeigt, bekommt danach einen Unit-, Komponenten- oder E2E-Test.

## Ablauf

```sh
npm run live -- start --folder=<Projektordner>   # eigenes, frisches Profil; der Ordner steht zuletzt verwendet auf der Startseite
npm run live -- click "text=<Ordnername>"        # öffnet ihn; die Startseite lädt die Liste erst nach ein paar Sekunden
npm run live -- shot start                        # ganzes Fenster
npm run live -- eval "[...document.querySelectorAll('button')].map(b => b.innerText)"
npm run live -- click "button:has-text('Ended (')"
npm run live -- fill "input[aria-label=Suchen]" README   # ersetzt den Inhalt eines Felds, sendet nichts
npm run live -- width "header.bar" 520 390 300 240 # Breiten durchprobieren, Kontaktbogen breiten.png
npm run live -- film "header button.resume" --frames=60 --clip=".fullscreen"
npm run live -- logs --grep=MEINE-MARKE           # Konsole von Oberfläche und Hauptprozess
npm run live -- sessions                          # an welche laufenden Sessions sich die App hängt
npm run live -- stop
```

Jeder Befehl gibt die Pfade seiner Bilder aus. Bilder, Protokoll und Profil liegen unter `<Temp>/minimap-live/`, nie im Repo.

`click`, `fill` und `text` nehmen das erste sichtbare Element zum Selektor und melden sofort, wenn keines sichtbar ist. Jeder Befehl bricht nach 90 s mit Meldung ab (`--timeout=<s>`). Breite Bilder, etwa ganze Kopfzeilen, legt der Kontaktbogen untereinander. Eine Tastatur gibt es nicht; Tastenkürzel lassen sich mit `eval` und `dispatchEvent` auslösen. `fill` nie in den Composer einer Session, an der die Live-App hängt.

`eval` nimmt einen Ausdruck oder mehrere Anweisungen und gibt den Wert der letzten als JSON aus; eine Funktion, die nur dasteht, ruft es nicht auf (`undefined`). Ist dieser Wert ein Promise, wartet `eval` ihn ab. `await` geht nur in einer `async`-Funktion, die sich selbst aufruft und ihr Ergebnis mit `return` liefert, etwa `eval "(async () => { await document.fonts.ready; return document.fonts.size })()"`.

Die Breite der rechten Seitenleiste kommt aus der CSS-Variable `--right-sidebar-width` auf `.environment`; `eval "document.querySelector('.environment').style.setProperty('--right-sidebar-width', '380px')"` stellt sie für eine Aufnahme ein, ohne zu ziehen.

- **Profil:** Standard ist ein frisches Profil, so greift die Sperre gegen eine zweite Instanz nicht, und die Minimap des Nutzers darf offen bleiben. Die Sessions des geöffneten Ordners sieht die App trotzdem, denn sie liest das echte `~/.claude`. Ein Feld mit einer Session im Hintergrund hängt sein Terminal an diese Session an. Deshalb lieber einen Beispielordner nehmen und nie einen Ordner, dessen Sessions gerade in der Minimap des Nutzers laufen: Sonst schreiben zwei Prozesse in eine Session. `--profile=real` nimmt das Profil des Nutzers; das geht nur, solange seine Minimap zu ist, sonst endet die Dev-App sofort mit einer Meldung.
- **Sichere Zustände:** Eine beendete Session öffnet in der Leseansicht und hängt nichts an. Für Layout und Kopfzeilen ist sie der beste Prüfstand.
- **Marken:** `console.log('[MARKE]', …)` im Renderer oder Hauptprozess landet im Protokoll (`ELECTRON_ENABLE_LOGGING`). Die Dev-App lädt geänderte Renderer-Dateien neu. `film` nennt die Zeile, ab der das Protokoll zum Übergang gehört. Marken vor dem Commit wieder entfernen, am sichersten mit `git restore` auf die Dateien.
- **Breiten:** `width` setzt `style.width` auf dem Element selbst. Das genügt für Container Queries, deren Container das Element ist, etwa `header.bar` mit `container-type: inline-size`. Ein Raster oder Flex der Eltern kann die Breite begrenzen; dann zeigt der Ausschnitt Nachbarn, die darüber liegen. Danach bekommt es seine Breite zurück.
- **Film:** Klick, dann alle `--every` ms (Standard 150) ein Bild, `--frames` Bilder (Standard 40); jedes `--step`-te (Standard 5) kommt auf den Kontaktbogen `film.png`. Mit `--clip=<selector>` nur dieser Ausschnitt.

## Vorsicht

- Echte Sessions nie ohne Rückfrage fortsetzen, beenden oder beschreiben: Das ist laufende Arbeit des Nutzers. Zum Ausprobieren eine unbeteiligte, beendete Session oder einen eigenen Testordner nehmen und danach sagen, was noch läuft.
- Auch die Vorschau einer Karte hängt sich an eine laufende Hintergrund-Session an (`claude attach`). `click`, `status` und `sessions` nennen jede Session, an der die Live-App gerade hängt; sie suchen dafür `claude attach <id>` unter dem eigenen Prozess der Live-App. Taucht eine auf, nichts eingeben, was sie verändert, und lieber einen Ordner ohne laufende Sessions nehmen.
- Eine Hintergrund-Session, die die Prüfung gestartet oder fortgesetzt hat, mit `claude stop <id>` beenden, nie über ihren Prozess: Den startet der Daemon von Claude Code sofort neu.
- `stop` beendet nur die selbst gestartete App. Andere Electron-Prozesse, etwa E2E-Läufe anderer Sessions, bleiben.
- Während eine E2E-Suite läuft, keine Live-App starten: Beide holen Fenster nach vorn, und die Fälle der Suite hängen vom Fokus ab.
