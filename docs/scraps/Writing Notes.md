Put Markdown (`.md`) or Cosense (`.sb` or `.scb`) files in `scraps/` at the project root.

```text
.
├── node_modules
├── scraps
│   ├── Foo.md
│   └── Bar.md
├── src
│   └── content.config.ts
├── astro.config.ts
├── package.json
└── tsconfig.json
```

Pages can be linked to each other using wikilink notation.

```md
<!-- Foo.md -->

# Foo

This is [[Bar]].
```

Each filename becomes the page title and URL; for example, `scraps/hello.md` becomes `/hello/`.

> [!TIP]
> See [[Markdown Syntax]] and [[Cosense Syntax]] for syntax and examples.

## Pinned

Add `pinned: true` to frontmatter to place a note first in the index and show a pin icon on its card.

```yaml
---
pinned: true
---
```

## Visibility

Set `visibility` to `public`, `unlisted`, or `private` to control where a note appears.

```yaml
---
visibility: unlisted
---
```

Public notes appear in the index and search. Unlisted notes are generated at their URLs and show a notice, but are omitted from the index, search, and related notes. Private notes appear only on the development server and are omitted from the built site. The default is `public`.

## Title and Slug

Use `title` and `slug` in frontmatter to override the displayed title or URL path (useful for titles containing URL-reserved characters such as `#` or `?`).

```yaml
---
title: "C#"
slug: c-sharp
---
```

Other notes can link using either the filename or the frontmatter `title`.

## Dates

When sorting by `Updated` or `Created`, Astroscrap uses frontmatter dates first, then Git commit history, and finally filesystem timestamps as a fallback.

```yaml
---
created: 2026-01-01
updated: 2026-06-15
---
```

> [!NOTE]
> When deploying with GitHub Actions, set `fetch-depth: 0` on `actions/checkout` so Git commit history is available for `Created` and `Updated` timestamps.
