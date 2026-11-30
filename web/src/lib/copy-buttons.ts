// Copy buttons on the public pages: `<button data-copy="id">` copies the text of #id and says so in the nearest [role=status].
export function wireCopyButtons(root: Document): void {
  for (const btn of root.querySelectorAll<HTMLButtonElement>("button[data-copy]")) {
    btn.addEventListener("click", async () => {
      const text = root.getElementById(btn.dataset.copy ?? "")?.textContent ?? "";
      const status = btn.closest("section")?.querySelector<HTMLElement>("[role=status]");
      try {
        await navigator.clipboard.writeText(text);
        if (status) status.textContent = status.dataset.copied ?? "";
      } catch {
        if (status) status.textContent = status.dataset.failed ?? "";
      }
    });
  }
}
