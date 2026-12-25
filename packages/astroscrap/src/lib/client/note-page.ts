import { toCsv } from "../markdown/csv";

function initCodeCopyButtons() {
  document.querySelectorAll<HTMLButtonElement>(".cosense-copy").forEach((button) => {
    let reset: ReturnType<typeof setTimeout>;
    button.addEventListener("click", async () => {
      const figure = button.closest("figure");
      const code = figure?.querySelector("pre code")?.textContent;
      const status = figure?.querySelector(".cosense-copy-status");
      if (code === undefined || !status) return;
      try {
        await navigator.clipboard.writeText(code);
        status.textContent = "Code copied.";
        button.dataset.copied = "";
        clearTimeout(reset);
        reset = setTimeout(() => {
          delete button.dataset.copied;
        }, 2000);
      } catch {
        delete button.dataset.copied;
        status.textContent = "Could not copy code.";
      }
    });
  });
}

function initTableDownloadButtons() {
  document.querySelectorAll<HTMLButtonElement>(".cosense-download").forEach((button) => {
    button.addEventListener("click", () => {
      const rows = [...(button.closest("figure")?.querySelectorAll("tr") ?? [])].map((row) =>
        [...row.querySelectorAll("td")].map((cell) => cell.innerText),
      );
      const url = URL.createObjectURL(
        new Blob(["\ufeff", toCsv(rows)], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${button.dataset.name?.replace(/\.csv$/i, "") || "table"}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
}

initCodeCopyButtons();
initTableDownloadButtons();
