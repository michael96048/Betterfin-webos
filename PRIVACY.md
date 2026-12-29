# Privacy Policy

Betterfin is an LG webOS TV client that you point at a Jellyfin server you choose.

## What Betterfin does not do

- Betterfin does not include advertising or third-party tracking.
- Betterfin does not send your library, watch history, credentials, or Jellyfin server URL to the Betterfin developers.
- Betterfin does not operate a cloud account, proxy, or hosted Jellyfin server.
- Betterfin never collects passwords. A password you type is sent only to the Jellyfin server you entered, and it is not stored by Betterfin after sign-in.

## What Betterfin does communicate

Betterfin communicates with:

1. The Jellyfin server URL that you enter on your LG webOS TV. Aside from the Betterfin API described below, Betterfin talks only to your own Jellyfin server.
2. Standard webOS platform services required to run an app (for example, the device itself). Betterfin does not add extra tracking on top of those platform services.
3. The Betterfin API, a Cloudflare Worker, when you submit **Report a Problem / Suggest a Feature**, or when automatic error reports are enabled.

The server URL, signed-in user name, and session token are stored only on the TV so the app can reconnect to **your** server. That data is sent only to the Jellyfin server you configured.

## Automatic error reports

During beta, **Automatically Send Error Reports** is on by default. You can turn it off anytime in Betterfin Settings.

When it is on, Betterfin sends sanitized crash and error reports to the Betterfin API. Those reports do not include server addresses, usernames, passwords or tokens, IP addresses, or watch history.

## Report a Problem / Suggest a Feature

If you use **Report a Problem / Suggest a Feature**, Betterfin sends the message you type, the report type, and the platform name to the same Betterfin API. You may opt in to attach safe non-personal diagnostics: app version, webOS version, device model, and an error code. These reports do not include server addresses, usernames, passwords or tokens, IP addresses, or watch history.

## Your Jellyfin server

Your Jellyfin server administrator controls how that server stores accounts, library metadata, and playback activity. Review the privacy practices of the server you connect to.

## Contact

Privacy questions about Betterfin should be filed against this repository, or sent with **Report a Problem / Suggest a Feature** in the app. Do not include server URLs, passwords, or other personal data in public issues.
