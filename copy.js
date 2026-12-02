document.addEventListener("click", async (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const btn = target?.closest("button[data-copy]");
  const value = btn?.dataset.copy;
  if (!btn || !value) return;

  let status = document.getElementById("copy-status");
  if (!status) {
    status = document.createElement("p");
    status.id = "copy-status";
    status.className = "visually-hidden";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    document.body.appendChild(status);
  }

  const prior = btn.textContent;
  const restore = (label) => {
    window.setTimeout(() => {
      btn.textContent = prior;
      status.textContent = "";
    }, 1400);
    btn.textContent = label;
    status.textContent = label;
  };

  try {
    await navigator.clipboard.writeText(value);
    restore("Copied");
  } catch {
    restore("Copy failed");
  }
});
