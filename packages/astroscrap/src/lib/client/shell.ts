type ThemeMode = "system" | "light" | "dark";

const NEXT_THEME: Record<ThemeMode, ThemeMode> = {
  system: "light",
  light: "dark",
  dark: "system",
};

function initThemeToggle() {
  const buttons = document.querySelectorAll<HTMLButtonElement>(".theme-toggle");
  const root = document.documentElement;
  let theme: ThemeMode =
    root.dataset.theme === "light" || root.dataset.theme === "dark" ? root.dataset.theme : "system";

  const syncButtons = () => {
    const label = `Color theme: ${theme}. Switch to ${NEXT_THEME[theme]}.`;
    for (const button of buttons) {
      button.setAttribute("aria-label", label);
      button.title = label;
      button.querySelectorAll<HTMLElement>("[data-theme-icon]").forEach((icon) => {
        icon.hidden = icon.dataset.themeIcon !== theme;
      });
      button.hidden = false;
    }
  };

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      theme = NEXT_THEME[theme];
      if (theme === "system") delete root.dataset.theme;
      else root.dataset.theme = theme;
      syncButtons();
      try {
        localStorage.setItem("astroscrap-theme", theme);
      } catch {
        // The selected theme still applies to this page.
      }
    });
  });

  syncButtons();
}

function initSearchReset() {
  document.querySelectorAll<HTMLFormElement>(".search").forEach((form) => {
    const input = form.querySelector<HTMLInputElement>("input");
    const reset = form.querySelector<HTMLButtonElement>('button[type="reset"]');
    if (!input || !reset) return;

    const update = () => {
      reset.hidden = !input.value;
    };
    input.addEventListener("input", update);
    window.addEventListener("pageshow", update);
    form.addEventListener("reset", () => {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
    update();
  });
}

initThemeToggle();
initSearchReset();
