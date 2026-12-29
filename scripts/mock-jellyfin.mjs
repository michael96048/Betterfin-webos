import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SAMPLE_VIDEO = join(dirname(fileURLToPath(import.meta.url)), "sample.mp4");

const PORT = Number(process.env.MOCK_JELLYFIN_PORT || 8096);
const TOKEN = "mock-access-token";
const USER_ID = "user-demo";

const items = [
  movie("m1", "Harbor Lights", 2021, "A night crew follows a signal across the bay.", 32),
  movie("m2", "Copper Ridge", 2019, "Two siblings reopen a mountain observatory.", 0),
  movie("m3", "Northline", 2024, "A freight train carries a sealed archive west.", 0),
  movie("m4", "Glass Harbor", 2018, "A cartographer maps a city that rearranges at dusk.", 0),
  episode("e1", "s1", "Signal Hill", "Pilot", 1, 1, "The town radio starts answering back.", 48),
  episode("e2", "s1", "Signal Hill", "Night Watch", 1, 2, "The crew traces a second transmission.", 0),
  episode("e3", "s2", "Field Notes", "Low Tide", 2, 1, "A research boat loses contact.", 0),
  episode("e4", "s2", "Field Notes", "Drift", 2, 2, "The crew follows debris to a quiet inlet.", 0),
];

function movie(id, name, year, overview, percent) {
  return {
    Id: id,
    Name: name,
    Type: "Movie",
    ProductionYear: year,
    Overview: overview,
    OfficialRating: "PG-13",
    RunTimeTicks: 90 * 60 * 10_000_000,
    ImageTags: { Primary: "p" },
    UserData: {
      PlaybackPositionTicks: percent ? Math.round((percent / 100) * 90 * 60 * 10_000_000) : 0,
      PlayedPercentage: percent,
      Played: false,
    },
  };
}

function episode(id, seriesId, seriesName, name, season, episodeNumber, overview, percent) {
  return {
    Id: id,
    Name: name,
    Type: "Episode",
    SeriesId: seriesId,
    SeriesName: seriesName,
    ParentIndexNumber: season,
    IndexNumber: episodeNumber,
    Overview: overview,
    RunTimeTicks: 42 * 60 * 10_000_000,
    ImageTags: { Primary: "p" },
    UserData: {
      PlaybackPositionTicks: percent ? Math.round((percent / 100) * 42 * 60 * 10_000_000) : 0,
      PlayedPercentage: percent,
      Played: false,
    },
  };
}

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  });
  res.end(data);
}

function posterSvg(title, hue) {
  return `<?xml version="1.0"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">
    <rect width="400" height="600" fill="hsl(${hue} 45% 18%)"/>
    <rect x="24" y="24" width="352" height="552" fill="none" stroke="hsl(${hue} 70% 60%)" stroke-width="6"/>
    <text x="200" y="300" text-anchor="middle" fill="white" font-size="36" font-family="sans-serif">${title}</text>
  </svg>`;
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    });
    res.end();
    return;
  }

  if (url.pathname === "/System/Info/Public") {
    json(res, 200, { ServerName: "Demo Library", Version: "10.10.0", Id: "demo-server" });
    return;
  }

  if (url.pathname === "/Users/Public") {
    json(res, 200, [{ Id: USER_ID, Name: "Demo", HasPassword: true }]);
    return;
  }

  if (url.pathname === "/Users/AuthenticateByName" && req.method === "POST") {
    const body = JSON.parse((await readBody(req)) || "{}");
    if (String(body.Username || "").toLowerCase() === "demo" && body.Pw === "demo") {
      json(res, 200, { AccessToken: TOKEN, User: { Id: USER_ID, Name: "Demo" } });
      return;
    }
    json(res, 401, { error: "Invalid" });
    return;
  }

  if (url.pathname === `/Users/${USER_ID}/Items/Resume`) {
    json(res, 200, { Items: items.filter((item) => (item.UserData.PlayedPercentage || 0) > 0) });
    return;
  }

  if (url.pathname === "/Shows/NextUp") {
    json(res, 200, { Items: items.filter((item) => item.Id === "e2" || item.Id === "e3") });
    return;
  }

  if (url.pathname === `/Users/${USER_ID}/Items/Latest`) {
    const type = url.searchParams.get("IncludeItemTypes");
    json(res, 200, items.filter((item) => item.Type === type));
    return;
  }

  const itemMatch = url.pathname.match(new RegExp(`^/Users/${USER_ID}/Items/([^/]+)$`));
  if (itemMatch) {
    const item = items.find((entry) => entry.Id === itemMatch[1]);
    json(res, item ? 200 : 404, item || { error: "missing" });
    return;
  }

  const imageMatch = url.pathname.match(/^\/Items\/([^/]+)\/Images\/Primary$/);
  if (imageMatch) {
    const item = items.find((entry) => entry.Id === imageMatch[1]);
    const hue = item ? (item.Name.length * 17) % 360 : 200;
    res.writeHead(200, {
      "Content-Type": "image/svg+xml",
      "Access-Control-Allow-Origin": "*",
    });
    res.end(posterSvg(item?.Name || "Title", hue));
    return;
  }

  const playbackMatch = url.pathname.match(/^\/Items\/([^/]+)\/PlaybackInfo$/);
  if (playbackMatch && req.method === "POST") {
    json(res, 200, {
      PlaySessionId: randomUUID(),
      MediaSources: [
        {
          Id: playbackMatch[1],
          Container: "mp4",
          SupportsDirectPlay: true,
          SupportsDirectStream: true,
          SupportsTranscoding: true,
          DefaultAudioStreamIndex: 1,
          MediaStreams: [
            { Index: 0, Type: "Video", Codec: "h264", DisplayTitle: "1080p H264" },
            { Index: 1, Type: "Audio", Codec: "aac", Language: "eng", DisplayTitle: "English AAC" },
            { Index: 2, Type: "Subtitle", Codec: "vtt", Language: "eng", DisplayTitle: "English" },
          ],
        },
      ],
    });
    return;
  }

  if (url.pathname.startsWith("/Videos/") && url.pathname.includes("/stream")) {
    const body = existsSync(SAMPLE_VIDEO) ? readFileSync(SAMPLE_VIDEO) : Buffer.from([]);
    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Access-Control-Allow-Origin": "*",
      "Content-Length": String(body.length),
    });
    res.end(body);
    return;
  }

  if (url.pathname.startsWith("/Sessions/Playing")) {
    json(res, 204, {});
    return;
  }

  json(res, 404, { error: "Not found", path: url.pathname });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock Jellyfin listening on http://127.0.0.1:${PORT}`);
});
