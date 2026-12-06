# Linux Music Client

An experimental, unofficial Deezer client for Linux, not affiliated with Deezer.

> **Experimental prototype** — This project is not intended for wide distribution. Its functionality, security, and compatibility with Deezer are not guaranteed. Use it at your own risk.

Code licensed under [GPL-3.0-only](LICENSE).

## Requirements

- Node.js 24 LTS (see `.nvmrc`)
- pnpm 12.26.0, installed globally with npm
- An internet connection and a Deezer account

## Development

```bash
nvm use
npm install --global pnpm@12.26.0
pnpm install
pnpm start
```

## Checks

```bash
pnpm typecheck
pnpm build
pnpm test
```

## Continuous integration

[![CI](https://github.com/bloron/deezer-linux-client/actions/workflows/ci.yml/badge.svg)](https://github.com/bloron/deezer-linux-client/actions/workflows/ci.yml)

Pushes to `main` and pull requests trigger a GitHub Actions workflow on Ubuntu 24.04. It installs pnpm with npm, checks TypeScript, runs the tests, and builds the AppImage and `.deb`. Both packages can be downloaded for 14 days from the run's **Artifacts** section on the [Actions](https://github.com/bloron/deezer-linux-client/actions) tab. The workflow does **not create a GitHub release** or publish packages automatically.

## Linux packages

Build both packages (x86-64 on an x86-64 machine):

```bash
pnpm build:linux
```

The files `release/deezer-linux-client-0.1.0-amd64.deb` and `release/deezer-linux-client-0.1.0-x86_64.AppImage` are generated locally and are not tracked by Git. The package icon, which does not use Deezer branding, can be regenerated with `pnpm generate:icon`.

To install the Debian/Ubuntu package:

```bash
sudo apt install ./release/deezer-linux-client-0.1.0-amd64.deb
deezer-linux-client
```

The `.deb` automatically installs its own AppArmor profile at `/etc/apparmor.d/deezer-linux-client` (removed on uninstall). It **does not replace** the development profile at `/etc/apparmor.d/linux-music-client`.

To run the AppImage:

```bash
./release/deezer-linux-client-0.1.0-x86_64.AppImage
```

It requires FUSE 2 (`libfuse2` or `libfuse2t64`, depending on the Ubuntu version). Without FUSE 2, temporary extraction works on some machines with `APPIMAGE_EXTRACT_AND_RUN=1 ./release/deezer-linux-client-0.1.0-x86_64.AppImage`, but is slower. The AppImage does **not** install an AppArmor profile: if the Chromium sandbox fails with `No usable sandbox`, prefer the `.deb` rather than `--no-sandbox`. Installation, sign-in, playback, and the tray were verified with the `.deb` on Ubuntu; the AppImage was only started here via extraction, without a playback test.

The application displays the official Deezer web player. Browser identification removes Electron-specific markers while retaining the actual Chromium version; it does not change codecs or DRM capabilities. Playback still depends on Deezer's compatibility with this browser. Browser sessions are kept in the Electron user profile.

The native Electron menu bar is hidden by default; press **Alt** to show it temporarily. It has a **Preferences** menu; the Deezer menus and tray menu remain available.

## Single instance

Only one instance can use a given user profile. If the application is launched again, it restores the existing window (even if it is hidden in the tray or minimized) without creating another player. The lock is specific to the Electron profile: a separate data profile remains independent.

## Open a Deezer link

Pass a Deezer URL to the installed package's command:

```bash
deezer-linux-client 'https://www.deezer.com/fr/album/123'
```

The link opens in the existing window, or starts the application if it is closed. HTTPS URLs for `deezer.com`, `www.deezer.com`, and `account.deezer.com`, as well as `link.deezer.com` short links, are accepted; other URLs passed as arguments are ignored. There is **no browser integration**: clicking a link in your browser still opens it normally, and the client does not register as the default browser. The AppImage also accepts URLs as arguments.

## Start on login

In the **installed `.deb` package**, click **Start on login: disabled** in the tray's or native menu's (**Alt**) **Preferences** to enable autostart (disabled by default). The label changes to **enabled** in both menus; click again to disable it. The client creates `~/.config/autostart/deezer-linux-client.desktop` (or an entry under `$XDG_CONFIG_HOME/autostart`); disabling the option removes that entry. It does not modify an existing entry it does not recognize or any global system settings. The window stays hidden when started automatically, but a manual launch shows it; playback is not intentionally started. If the tray is unavailable, the window stays visible. This option is not shown in development or in the AppImage.

## Preferences

The tray and native menu (**Alt → Preferences**) show the same settings and keep their states synchronized. **Close window: hide** is the default; click it to switch to **quit** (and vice versa). This choice is stored in `preferences.json` in the Electron user profile. When **quit** is selected, the Close button exits the application, even during playback or when other Deezer windows are open. A close cancellation from the page is ignored only for an explicit close request; its navigation handling is unchanged. If the tray is unavailable, closing the window always exits the application. Start-on-login remains available only in the installed `.deb`. There is no notification setting: the application does not send notifications yet.

## Linux media controls (MPRIS)

Chromium, embedded in Electron, already publishes the Deezer player on D-Bus under a name such as `org.mpris.MediaPlayer2.chromium.instance<PID>`, with the identity `linux-music-client`. It provides playback state, title, artist, album, cover art, and play/pause, next, previous, and seek controls. The application therefore does **not add a second MPRIS player**, which would create duplicate controls.

To check that the player is present during playback:

```bash
busctl --user list | grep org.mpris.MediaPlayer2.chromium
```

If `playerctl` is installed, `playerctl -l` lists the player; use its displayed name with `playerctl -p PLAYER_NAME metadata` or `playerctl -p PLAYER_NAME play-pause`. The name and PID change on each launch. Media keys also depend on your desktop environment's configuration: test them directly in GNOME or KDE.

## Tray icon

The notification-area icon shows or hides the window. Closing the window hides it without stopping the music; use **Quit** in the tray menu to exit. The tray's playback commands use the MPRIS player of this Electron instance and require `busctl` (provided by `systemd` on Ubuntu/Debian). They are available after the Deezer player starts. Depending on the desktop environment, particularly GNOME, showing the tray icon may require a StatusNotifier/AppIndicator extension.

## Sandbox on Ubuntu

On Ubuntu 23.10+, AppArmor may prevent creation of Chromium sandbox namespaces for the Electron binary installed in `node_modules`. If `pnpm start` fails with `No usable sandbox`, create a profile **targeted at the binary's absolute path** (repeat if the path changes after an Electron update):

```bash
ELECTRON_BIN="$(realpath node_modules/electron/dist/electron)"
printf 'abi <abi/4.0>,\ninclude <tunables/global>\nprofile linux-music-client "%s" flags=(unconfined) {\n  userns,\n}\n' "$ELECTRON_BIN" | sudo tee /etc/apparmor.d/linux-music-client > /dev/null
sudo apparmor_parser -r /etc/apparmor.d/linux-music-client
pnpm start
```

**After `pnpm install` or a dependency change**, the path under `node_modules/.pnpm/` may change even if the Electron version stays the same. If the SUID error reappears, close the application and **rerun the entire block above**: `realpath` locates the new binary and `apparmor_parser -r` replaces the existing development profile. Do not change the permissions of `chrome-sandbox` in `node_modules` to work around this issue.

The `unconfined` profile is an AppArmor exception **limited to this path** to allow `userns`; the Chromium sandbox stays active. Do not run this web client with `--no-sandbox` or disable the AppArmor restriction globally. The profile also grants `userns` to any other binary run from this path: do not place the project in a directory that other users can write to.

### Remove the AppArmor permission

First close the application, then unload the profile **before** deleting its file:

```bash
sudo apparmor_parser -R /etc/apparmor.d/linux-music-client
sudo rm /etc/apparmor.d/linux-music-client
```

This procedure removes only the `userns` exception created for this project; it does not change the global AppArmor configuration. Without another sandbox method configured, `pnpm start` will fail again with `No usable sandbox` on affected systems.

## Current limitations

Only `deezer.com`, `www.deezer.com`, `account.deezer.com`, and `link.deezer.com` can open in the application. Other HTTPS links encountered during navigation open in the system browser; non-HTTPS links are blocked. Some sign-in flows involving an external provider may therefore not work yet. Web permissions (microphone, notifications, etc.) are denied.

## Playback diagnostics

If Deezer reports that your browser version is unsupported or refuses to play a track, first check whether playback works with the same account in a recent Chrome or Firefox. To inspect the embedded browser, open developer tools:

```bash
DEEZER_DEBUG=1 pnpm start
```

In the **Console** tab, run the following command **on the Deezer page**:

```js
({
  userAgent: navigator.userAgent,
  brands: navigator.userAgentData?.brands,
  audio: ['audio/mpeg', 'audio/mp4; codecs="mp4a.40.2"', 'audio/ogg; codecs="vorbis"']
    .map(type => [type, document.createElement('audio').canPlayType(type)])
})
```

After changing browser identification, fully close and relaunch the application before trying playback again. Compare these results with Chrome or Firefox. Do not share screenshots of the *Network* or *Application* tabs: they may contain session credentials. This diagnostic alone does not establish compatibility with any DRM protection; it helps distinguish a rejected browser from a missing codec.
