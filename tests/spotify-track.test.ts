import assert from "node:assert/strict";
import test from "node:test";
import { parseSpotifyPlayback } from "../api/spotify-track";

const playback = { is_playing: true, currently_playing_type: "track" };

test("Spotify skips unnamed artists and trims the remaining names", () => {
  const track = parseSpotifyPlayback({
    ...playback,
    item: {
      name: "  ",
      artists: [
        {},
        { name: " First " },
        { name: null },
        { name: " " },
        { name: "Second" },
      ],
      album: { name: " " },
    },
  });
  assert.ok(track.isPlaying);
  assert.equal(track.artist, "First, Second");
  assert.equal(track.title, "Unknown");
  assert.equal(track.album, "Unknown");
});

test("Spotify uses the artist fallback when every name is blank", () => {
  const track = parseSpotifyPlayback({
    ...playback,
    item: { artists: [{}, { name: null }, { name: " " }] },
  });
  assert.ok(track.isPlaying);
  assert.equal(track.artist, "Unknown");
});

for (const [label, images, expected] of [
  [
    "uses a larger image when the best-fit URL is blank",
    [
      { width: 300, url: "" },
      { width: 640, url: "https://i.scdn.co/large" },
    ],
    "https://i.scdn.co/large",
  ],
  [
    "skips blank URLs when no dimensions are available",
    [{ url: "" }, { url: "   " }, { url: "https://i.scdn.co/fallback" }],
    "https://i.scdn.co/fallback",
  ],
  [
    "uses the largest image below the target size",
    [
      { width: 64, url: "https://i.scdn.co/small" },
      { width: 160, url: "https://i.scdn.co/largest" },
    ],
    "https://i.scdn.co/largest",
  ],
  [
    "uses the first valid URL when dimensions are missing",
    [null, { width: 300 }, { url: "https://i.scdn.co/fallback" }],
    "https://i.scdn.co/fallback",
  ],
  [
    "skips malformed and untrusted URLs before comparing image sizes",
    [
      { width: 300, url: "broken" },
      { width: 300, url: "https://untrusted.example/image" },
      { width: 300, url: "https://.scdn.co/image" },
      { width: 640, url: "https://i.scdn.co/large" },
    ],
    "https://i.scdn.co/large",
  ],
  [
    "uses a valid image without dimensions when all sized URLs are invalid",
    [
      { width: 300, url: "https://user@i.scdn.co/image" },
      { width: 160, url: "https://i.scdn.co:8080/image" },
      { url: "https://i.scdn.co/fallback" },
    ],
    "https://i.scdn.co/fallback",
  ],
  ["returns no artwork for an empty list", [], ""],
  [
    "rejects untrusted images without dimensions",
    [{ url: "https://untrusted.example/image" }],
    "",
  ],
] as const) {
  test(`Spotify ${label}`, () => {
    const track = parseSpotifyPlayback({
      ...playback,
      item: { album: { images } },
    });
    assert.ok(track.isPlaying);
    assert.equal(track.albumArt, expected);
  });
}
