const input = document.querySelector<HTMLInputElement>("#note-search")!;
const form = input.form!;
const list = document.querySelector<HTMLElement>("#search-suggestions")!;
const searchStatus = document.querySelector<HTMLElement>("#search-status")!;
let options: HTMLElement[] = [];
let loading: Promise<void> | undefined;
const normalize = (text: string) => text.normalize("NFKC").toLowerCase();
let matches: HTMLElement[] = [];
let active = -1;

function select(index: number) {
  matches[active]?.setAttribute("aria-selected", "false");
  active = index;
  matches[active]?.setAttribute("aria-selected", "true");
  if (matches[active]) input.setAttribute("aria-activedescendant", matches[active].id);
  else input.removeAttribute("aria-activedescendant");
}

function close() {
  list.hidden = true;
  input.setAttribute("aria-expanded", "false");
  select(-1);
}

function update() {
  const query = normalize(input.value).trim();
  const words = query.split(/\s+/);
  select(-1);
  matches = options.filter((option) => {
    const matched = Boolean(query) && words.every((word) => option.dataset.search!.includes(word));
    option.hidden = !matched;
    return matched;
  });
  list.hidden = matches.length === 0;
  input.setAttribute("aria-expanded", String(!list.hidden));
}

input.addEventListener("input", update);
input.addEventListener("focus", () => {
  loading ??= fetch(list.dataset.url!)
    .then((response) => {
      if (!response.ok) throw new Error("Search index unavailable");
      return response.json() as Promise<{ id: string; href: string; search: string }[]>;
    })
    .then((notes) => {
      options = notes.map((note, index) => {
        const option = document.createElement("li");
        option.id = `suggestion-${index}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.dataset.search = normalize(note.search);
        const link = document.createElement("a");
        link.href = note.href;
        link.tabIndex = -1;
        link.textContent = note.id;
        option.append(link);
        return option;
      });
      list.replaceChildren(...options);
      searchStatus.textContent = "";
      if (document.activeElement === input) update();
    })
    .catch(() => {
      loading = undefined;
      searchStatus.textContent = "Search could not be loaded. Focus the search field to try again.";
    });
  update();
});
input.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    close();
  } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
    event.preventDefault();
    select(
      event.key === "ArrowDown"
        ? (active + 1) % matches.length
        : active <= 0
          ? matches.length - 1
          : active - 1,
    );
    matches[active].scrollIntoView({ block: "nearest" });
  }
});
form.addEventListener(
  "submit",
  (event) => {
    event.preventDefault();
    const selected = matches[active] ?? (matches.length === 1 ? matches[0] : undefined);
    if (selected) {
      location.href = selected.querySelector<HTMLAnchorElement>("a")!.href;
    }
  },
  true,
);
document.addEventListener("pointerdown", (event) => {
  if (!form.contains(event.target as Node)) close();
});
