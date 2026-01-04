# Klauenpflege PWA – installierbare Variante (Android)

Diese App ist eine **Progressive Web App (PWA)**. Auf Android/Chrome wird sie nach der Installation als **normale App (WebAPK)** angezeigt:
- eigenes Icon
- Vollbild (ohne Browser-Leiste)
- offlinefähig (Service Worker Cache)

## 1) Voraussetzungen
Damit „Installieren“ angeboten wird, brauchst du:
- **HTTPS** (z.B. eigene Domain, GitHub Pages) **oder**
- Lokal auf einem PC: `http://localhost`

> Hinweis: Ein „echtes APK“ kann man zusätzlich bauen (TWA/Capacitor). Diese PWA-Version ist aber meist die beste Lösung im Stall,
> weil sie schnell updatebar ist und ohne Play Store funktioniert.

## 2) Installation auf Android (Chrome / Edge)
1. App-Ordner auf einen HTTPS-Webspace kopieren (z.B. `https://deine-domain/klauenpflege/`)
2. Seite am Tablet öffnen.
3. Es erscheint oben rechts ein Button **„Installieren“** oder im Browser-Menü:
   **„Zum Startbildschirm hinzufügen“** / **„App installieren“**.
4. Danach findest du die App wie gewohnt im App-Launcher.

## 3) Offline
- Einmal online öffnen → danach funktioniert alles auch ohne Internet.
- Daten werden lokal gespeichert (localStorage). Export als CSV/PDF jederzeit.

## 4) Dateien
- `index.html` UI
- `app.js` Logik (Speichern, Empfehlungen, Exporte)
- `sw.js` Offline Cache
- `manifest.webmanifest` Install/Icons
