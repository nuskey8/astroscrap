Pass site options to `astroscrap()` in `astro.config.ts`:

```ts
astroscrap({
  title: "My Scrap",
  icon: "/icon.svg",
  author: "Your Name",
  lang: "en",
  search: { placeholder: "Search notes..." },
  sort: true,
});
```

The defaults are `Astroscrap` for `title`, an empty string for `author`, `en` for `lang`, `Search notes...` for the search placeholder, and `true` for `sort`. `lang` sets the HTML language; the built-in interface text is in English. Set `sort: false` to hide the index sort control and skip generating `/_astroscrap/notes.json`.

You can also use an Astro component for the title. The text is used for page titles and the accessible name.

```ts
astroscrap({
  title: { text: "My Scrap", component: "./src/components/Brand.astro" },
});
```

The component is rendered inside the home link, so it must not contain a link. See [[Header]] and [[Footer]] for additional customization.

## Header

Use `header.items` to display icon links, text, custom Astro components, and the theme switcher in order. The theme switcher is hidden by default, and the site follows the system color scheme when it is omitted:

```ts
astroscrap({
  header: {
    items: [
      { type: "themeToggle" },
      { type: "brand", brand: "siGithub", label: "GitHub", url: "https://github.com/example" },
      { type: "brand", brand: "siX", label: "X", url: "https://x.com/example" },
      { type: "icon", icon: "Mail", label: "Email", url: "mailto:hello@example.com" },
      { type: "text", text: "About", url: "/about/" },
      { type: "text", text: "Hello" },
      { type: "component", component: "./src/components/HeaderBadge.astro" },
    ],
  },
});
```

| Property | Description                                                        |
| -------- | ------------------------------------------------------------------ |
| `type`   | Item type: `brand`, `icon`, `text`, `component`, or `themeToggle`. |
| `brand`  | A Simple Icons export name. (optional)                             |
| `icon`   | A Lucide PascalCase name. (optional)                               |
| `label`  | An accessible name.                                                |
| `url`    | Destination URL. (optional)                                        |

## Footer

You can specify the text or Astro component to be used in the footer. Setting it to `false` will hide it.

```ts
astroscrap({ footer: "Made with Scrap" });
astroscrap({ footer: { component: "./src/components/Footer.astro" } });
astroscrap({ footer: false });
```
