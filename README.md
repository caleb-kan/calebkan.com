# [calebkan.com](https://www.calebkan.com/)

I use this site to share my contact details, GitHub activity, and what
I’m listening to on Spotify.

## Run locally

Use Node.js 24 and run these commands from the project folder.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:8787>. The page updates as you edit it.

To show live GitHub and Spotify data, copy [`.dev.vars.example`](.dev.vars.example)
to `.dev.vars`, fill in the four values, and restart the server. Keep
`.dev.vars` private. You can run the tests without credentials.

## Check your changes

Stop any servers on ports 8787 and 8788 first. Install the test browsers
with `npx playwright install chromium webkit` on your first run.

```sh
npm run check
npm run test:browser
```

The first command checks formatting and types, builds the site, and runs
the unit tests. The second tests the site in Chromium and WebKit.

See the [maintenance guide](docs/maintenance.md) for previews, deployment,
and troubleshooting.
