# Selbst aktualisieren mit electron-updater; macOS nur Hinweis bis zur Developer ID

Entscheidung aus dem [Grilling Updates](../../.scratch/updates/issues/01-grilling-updates.md), 2026-12-12. Berührt [security/05](../../.scratch/security/issues/05-entscheidung-signieren-vor-veroeffentlichung.md) (Signieren), entscheidet es aber nicht.

- Minimap aktualisiert sich mit `electron-updater` über den GitHub-Provider aus den Releases von `MichaelKayos/Minimap`. Jedes Release trägt `latest*.yml` und Blockmaps; der Download wird über SHA512 geprüft. Die Bibliothek steckt hinter einem Port im Hauptprozess (siehe [ADR 0015](0015-hauptprozess-als-duenne-schicht.md)).
- Ziele: Windows ein NSIS-Installer pro Benutzer (One-Click, ohne Administratorrechte, damit Updates ohne UAC-Abfrage laufen), macOS eine `.zip`, Linux das AppImage. Ein `dir`-Paket, `.deb` oder `.rpm` aktualisiert sich nicht.
- Die App lädt im Hintergrund und installiert beim nächsten Beenden oder über „Neu starten und aktualisieren“ nach der Rückfrage beim Beenden. Sie startet nie von selbst neu.
- macOS: Squirrel.Mac verlangt, dass das neue Paket die Signatur-Anforderung des installierten erfüllt. Eine Ad-hoc-Signatur ändert sich mit jedem Build, die Prüfung scheitert. Solange es keine Developer ID gibt, zeigt macOS nur „Update verfügbar“ mit Link zum Release. Mit Developer ID und Notarisierung gilt derselbe Weg wie unter Windows.
- Nur Pakete aus dem Release-Workflow haben den Updater an; lokale Builds fragen GitHub nie an.

Ausgeschlossen: ein eigener Updater, der die `.app` oder das Programm selbst tauscht (umgeht die Signaturprüfung); Neustart ohne Zutun; Updates für lokal gebaute Pakete; Überspringen einer Version und Downgrade.
