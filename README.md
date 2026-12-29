# Betterfin for LG webOS

A polished, independent LG webOS TV streaming app for self-hosted media servers compatible with Jellyfin.

Current version: **v0.1.0-alpha.1**

Betterfin for webOS is a living-room client for libraries you already host. Connect the app to your own media server, browse movies and TV, and play them on an LG TV with the remote D-pad, OK, Back, and the Magic Remote pointer.

This repository is a first prototype. It is written from scratch against the public Jellyfin REST API.

## Features in this prototype

- Server connect screen. You type the server address; nothing is hardcoded.
- User picker and username/password sign-in. The access token is stored only on the TV.
- Home rows for Continue Watching, Next Up, Latest Movies, and Latest TV, using poster cards.
- Item details with Play or Resume.
- HTML5 playback with direct play when the TV and file allow it, otherwise the server `TranscodingUrl` (HLS).
- Play/pause, seek, back, and audio/subtitle selection.
- Playback start, progress, and stop reports so resume works.
- Settings with the version label, sign out, **Automatically Send Error Reports** (on by default during beta, opt-out), and **Report a Problem / Suggest a Feature**.
- Remote-first navigation. There are no 3-dot menus.

## Privacy

Betterfin has no advertising and no third-party tracking. During beta, automatic error reports are on by default and can be turned off in Betterfin Settings under **Automatically Send Error Reports**. Those reports, and optional reports from **Report a Problem / Suggest a Feature**, are sanitized: no server addresses, usernames, passwords or tokens, IP addresses, or watch history. They are sent to the Betterfin API, a Cloudflare Worker. Betterfin otherwise talks only to your own Jellyfin server. Betterfin never collects passwords. See [PRIVACY.md](PRIVACY.md).

## License

The license for this repository is to be decided. No license file is included yet.

## Build

Install Node.js 22 or newer, then:

```bash
npm ci
npm run lint
npm test
npm run build
npm run package
```

`npm run package` writes a webOS `.ipk` under `dist-ipk/` using LG's `@webos-tools/cli` (`ares-package`).

## Browser preview

```bash
npm run dev
```

Open the local Vite URL. Arrow keys, Enter, and Escape stand in for the TV remote. You can also click with the pointer.

A mock Jellyfin API for UI checks:

```bash
npm run mock
```

Then connect the app to `http://127.0.0.1:8096` and sign in with username `Demo` and password `demo`. Those values exist only in the local mock script.

## Simulator

1. Install the [webOS TV Simulator](https://webostv.developer.lge.com/develop/tools/simulator-installation) for your desktop OS.
2. Build the app with `npm run build`.
3. Launch the simulator and open the packaged or built web app according to the simulator guide, or install the `.ipk` into the simulator if your simulator build supports `ares-install`.

The simulator is useful for layout and remote-key checks. Playback and Magic Remote behavior still need a real TV.

## Developer Mode install

1. Install Node.js and this repository's dependencies with `npm ci`.
2. On the LG TV, install **Developer Mode** from the LG Content Store, sign in, and turn Developer Mode on. Note the TV IP address.
3. Register the TV (replace the placeholders with your TV's address and passphrase from the Developer Mode app):

```bash
npx ares-setup-device
```

Add a device, enter the TV IP, port `9922`, user `prisoner`, and the passphrase shown on the TV. Then load the developer SSH key if the CLI asks.

4. Package and install:

```bash
npm run package
npx ares-install --device <device-name> dist-ipk/*.ipk
npx ares-launch --device <device-name> org.betterfin.webos
```

5. Open **Betterfin** on the TV and connect to your own media server.

Developer Mode sessions expire. If install fails later, reopen Developer Mode on the TV and extend the session.

## Attribution and disclaimer

Betterfin is an independent, unofficial third-party app. It is not affiliated with, endorsed by, or sponsored by the Jellyfin project. Jellyfin is used only to describe server compatibility. Each user connects to a media server they configure at runtime. This repository does not ship a server URL, credentials, or personal library data.
