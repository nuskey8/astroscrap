const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);

export function youTubeVideoId(url: URL): string | undefined {
  const host = url.hostname.toLowerCase();
  let id: string | null | undefined;

  if (host === "youtu.be") {
    id = url.pathname.slice(1);
  } else if (youtubeHosts.has(host)) {
    id =
      url.pathname === "/watch"
        ? url.searchParams.get("v")
        : /^\/(?:shorts|embed)\/([^/]+)/.exec(url.pathname)?.[1];
  }

  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

export const videoFile = (url: string) => /\.(?:mp4|webm)(?:[?#]|$)/i.test(url);
