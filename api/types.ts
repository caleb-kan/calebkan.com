export type GitHubEnv = Partial<Pick<Env, "GITHUB_TOKEN">>;

export type SpotifyEnv = Partial<
  Pick<
    Env,
    "SPOTIFY_CLIENT_ID" | "SPOTIFY_CLIENT_SECRET" | "SPOTIFY_REFRESH_TOKEN"
  >
>;
