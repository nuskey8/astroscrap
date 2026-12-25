interface GitHubRepository {
  full_name: string;
  description: string | null;
  stargazers_count: number;
  language: string | null;
}

type TwitterWindow = Window & { twttr?: { widgets?: { load: () => void } } };

function useFaviconFallback(icon: HTMLImageElement) {
  if (icon.dataset.fallback || icon.src.startsWith("data:")) {
    icon.hidden = true;
    return;
  }

  icon.dataset.fallback = "true";
  icon.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(icon.src).hostname)}&sz=32`;
}

function updateGitHubCard(card: HTMLElement) {
  const repository = card.dataset.repository;
  if (!repository) return;

  fetch(`https://api.github.com/repos/${repository.split("/").map(encodeURIComponent).join("/")}`)
    .then((response) => {
      if (!response.ok) throw new Error("GitHub API request failed");
      return response.json() as Promise<GitHubRepository>;
    })
    .then((repo) => {
      const title = card.querySelector(".card-title span");
      const description = card.querySelector(".card-description");
      const meta = card.querySelector(".card-meta");
      if (!title || !description || !meta) return;

      title.textContent = repo.full_name;
      description.textContent = repo.description ?? "";
      meta.textContent = [repo.language, `★ ${repo.stargazers_count.toLocaleString()}`]
        .filter(Boolean)
        .join(" · ");
    })
    .catch(() => {});
}

function loadTwitterWidget() {
  if (!document.querySelector(".twitter-tweet")) return;

  const script = document.createElement("script");
  script.src = "https://platform.twitter.com/widgets.js";
  script.async = true;
  script.addEventListener("load", () => {
    (window as TwitterWindow).twttr?.widgets?.load();
  });
  document.head.append(script);
}

for (const icon of document.querySelectorAll<HTMLImageElement>("img.card-icon")) {
  icon.addEventListener("error", () => useFaviconFallback(icon));
  if (icon.complete && !icon.naturalWidth) useFaviconFallback(icon);
}

for (const card of document.querySelectorAll<HTMLElement>(".github-card")) {
  updateGitHubCard(card);
}

loadTwitterWidget();
