# Maintaining calebkan.com

## Find the code

- [Page](../src/app.tsx) and [styles](../src/styles.css) control the layout.
  Vite builds the initial HTML from the same React components the browser uses.
  The [theme script](../src/theme-boot.ts) runs before the styles load.
- [GitHub](../api/github-contributions.ts) and [Spotify](../api/now-playing.ts)
  fetch the live data. The [browser](../src/lib/) and [Worker](../worker/index.ts)
  use [shared checks](../shared/) for incoming data.
- [Cloudflare configuration](../cloudflare.config.ts) defines the Worker,
  its bindings, and both domains. Only the `assets` folder under
  `.cloudflare/output/v1/workers/default` contains public files.

## Preview a change

Run [the project checks](../README.md#check-your-changes), then run
`npx cf deploy --prebuilt --dry-run` to check the deployment package.
Use `npm run preview` to open the build at <http://127.0.0.1:8787>.
Restart the preview after each rebuild.

For interface changes, check both themes, reduced motion, and phone and
desktop widths. Try a change in playback and a slow calendar response.

## Release or roll back

GitHub Actions checks pull requests and pushes to `main`. Cloudflare Workers
Builds runs `npm run check` and uses the tested output for both commands.

- On other branches, `npx cf workers versions create --prebuilt` uploads a
  preview without changing production traffic.
- On `main`, `npx cf deploy --prebuilt` publishes the site. Confirm the
  commit in Cloudflare and check [the live site](https://www.calebkan.com/).

For a manual release, sign in with `npx cf auth login`, run `npm run check`,
then run `npx cf deploy --prebuilt`. To roll back, open **Deployments** for
the `calebkan-com` Worker in Cloudflare.

## Restore missing live data

Check the response from [GitHub activity](https://www.calebkan.com/api/github-contributions)
or [Spotify playback](https://www.calebkan.com/api/now-playing).
Spotify normally returns `isPlaying: false` when nothing is playing.
For a rate limit, wait for the number of seconds in `Retry-After`.

The [local template](../.dev.vars.example) lists the four secret names.
Update production secrets in the Worker's **Settings** in Cloudflare and
`.dev.vars` separately for local development. Never put secrets in build
settings or logs.

- GitHub needs a token with `read:user` access.
- If Spotify rejects a refresh token, authorize the app again and replace
  `SPOTIFY_REFRESH_TOKEN`. Refreshing the access token does not extend the
  refresh token’s lifetime. Replace rotated refresh tokens too.
  See [Spotify’s token guide](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens).

## Update dependencies

[Dependabot](../.github/dependabot.yml) checks npm and GitHub Actions weekly.
Keep its Node types rule aligned with [the Node version](../.nvmrc).
Keep security alerts and security updates enabled.

Match Miniflare to the version required by `@cloudflare/vite-plugin`.
The build tests check that the plugin, the Cloudflare CLI, and the
disconnect tests share one copy of Miniflare and workerd.

## Preserve Cloudflare settings

These settings live outside the repository.

- **Canonical host redirect** sends `calebkan.com` to `https://www.calebkan.com`
  with a 308 redirect. Keep the path and query string. Run the redirect
  before security challenges to prevent an unwanted Safari download.
  Test it in a fresh private Safari window after a change.
- **Browser Cache TTL** should respect existing headers. GitHub data can
  be cached for up to one minute. Spotify playback must stay uncached.
  Keep query strings out of logs to protect authorization codes.
- **Minimum TLS Version** is 1.2. Keep HSTS at `63072000` seconds with
  subdomains, preload, and No-Sniff enabled. Update the zone through
  `PATCH /zones/{zone_id}/settings/security_header` and keep the
  [Worker headers](../worker/index.ts) in sync. The zone also covers the
  redirect, which runs before the Worker.
- Keep **Bot Fight Mode** on and **I’m Under Attack Mode** off during normal
  operation.
