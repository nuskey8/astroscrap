import type { RemarkPlugin } from "@astrojs/markdown-remark";
import type { Link, Paragraph, Parent } from "mdast";
import { siGithub } from "simple-icons";
import { visit } from "unist-util-visit";
import { youTubeVideoId, videoFile } from "./video.js";
import { fetchOpenGraph, type OpenGraph } from "./open-graph.js";

const githubIcon = `<svg class="card-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${siGithub.path}"></path></svg>`;
const tweetHosts = new Set(["x.com", "www.x.com", "twitter.com", "www.twitter.com"]);

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function replaceWithHtml(parent: Parent, index: number, value: string) {
  parent.children[index] = { type: "html", value };
}

function standaloneLink(node: Paragraph, source: string): Link | undefined {
  if (node.children.length !== 1) return;

  const link = node.children[0];
  if (link.type !== "link" || link.children.length !== 1 || link.children[0].type !== "text")
    return;

  const { start, end } = node.position ?? {};
  if (start?.offset === undefined || end?.offset === undefined) return;
  if (source.slice(start.offset, end.offset).trim() !== link.url) return;

  return link;
}

function httpUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : undefined;
  } catch {
    return undefined;
  }
}

function githubRepository(url: URL): string | undefined {
  if (url.hostname.toLowerCase() !== "github.com") return;
  const match = /^\/([\w.-]+)\/([\w.-]+)\/?$/.exec(url.pathname);
  return match ? `${match[1]}/${match[2]}` : undefined;
}

function isTweet(url: URL): boolean {
  return (
    tweetHosts.has(url.hostname.toLowerCase()) && /^\/\w+\/status\/(\d+)\/?$/.test(url.pathname)
  );
}

function renderVideoCard(videoId: string): string {
  return `<div class="video-card"><iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(videoId)}" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
}

function renderGitHubCard(href: string, label: string, repository: string): string {
  return `<a class="link-card github-card" href="${href}" data-repository="${escapeHtml(repository)}"><strong class="card-title">${githubIcon}<span>${label}</span></strong><span class="card-description"></span><span class="card-meta">${escapeHtml(repository)}</span></a>`;
}

function renderTweet(href: string): string {
  return `<blockquote class="twitter-tweet"><a href="${href}">View post on X</a></blockquote>`;
}

function renderLinkCard(
  url: URL,
  href: string,
  label: string,
  icon: string,
  title?: string,
): string {
  const heading = title ? escapeHtml(title) : label;
  return `<a class="link-card" href="${href}"><span class="card-content"><strong>${heading}</strong><span class="card-meta">${icon}${escapeHtml(url.hostname)}</span></span></a>`;
}

const remarkCards: RemarkPlugin<[]> = () => async (tree, file) => {
  const tasks: Promise<void>[] = [];
  const previews = new Map<string, Promise<OpenGraph>>();

  visit(tree, "paragraph", (node, index, parent) => {
    if (parent?.type !== "root" || index === undefined) return;

    const link = standaloneLink(node, String(file.value));
    if (!link) return;

    const url = httpUrl(link.url);
    if (!url) return;

    const videoId = youTubeVideoId(url);
    if (videoId) {
      replaceWithHtml(parent, index, renderVideoCard(videoId));
      return;
    }

    if (videoFile(url.href)) {
      replaceWithHtml(
        parent,
        index,
        `<video class="note-video" src="${escapeHtml(url.href)}" controls preload="metadata"></video>`,
      );
      return;
    }

    const repository = githubRepository(url);
    const href = escapeHtml(url.href);
    const label = escapeHtml(url.hostname + url.pathname);

    if (repository) {
      replaceWithHtml(parent, index, renderGitHubCard(href, label, repository));
      return;
    }

    if (isTweet(url)) {
      replaceWithHtml(parent, index, renderTweet(href));
      return;
    }

    const icon = `<img class="card-icon" src="${escapeHtml(new URL("/favicon.ico", url.origin).href)}" alt="" width="16" height="16">`;
    const render = (title?: string) => {
      replaceWithHtml(parent, index, renderLinkCard(url, href, label, icon, title));
    };

    render();
    let preview = previews.get(url.href);
    if (!preview) {
      preview = fetchOpenGraph(url);
      previews.set(url.href, preview);
    }
    tasks.push(
      preview.then((info) => {
        if (!info.title) console.warn(`Could not fetch Open Graph data for ${url.hostname}`);
        render(info.title);
      }),
    );
  });

  await Promise.all(tasks);
};

export default remarkCards;
