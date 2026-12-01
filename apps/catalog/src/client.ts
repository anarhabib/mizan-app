import "./styles.css";

// Progressive enhancement only: every page works without this script.

// A photo that fails to load fades out and leaves the named placeholder behind.
function markBroken(image: HTMLImageElement) {
  image.classList.add("is-broken");
  image.alt = "";
}
document.addEventListener(
  "error",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.hasAttribute("data-photo"))
      markBroken(target);
  },
  true,
);
// Photos near the 4:5 frame fill it; wide or very tall ones are shown whole.
function fit(image: HTMLImageElement) {
  const ratio = image.naturalWidth / image.naturalHeight;
  image.classList.toggle("fit-contain", ratio > 1.15 || ratio < 0.6);
}
document.addEventListener(
  "load",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.hasAttribute("data-photo"))
      fit(target);
  },
  true,
);
for (const image of document.querySelectorAll<HTMLImageElement>(
  "img[data-photo]",
)) {
  if (image.complete && image.naturalWidth === 0) markBroken(image);
  else if (image.complete) fit(image);
}

// "Show more" appends the next page in place; without JS it opens that page.
document.addEventListener("click", async (event) => {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(
    "a[data-more]",
  );
  const grid = document.querySelector<HTMLUListElement>("ul[data-grid]");
  if (!link || !grid || event.metaKey || event.ctrlKey || event.shiftKey)
    return;
  event.preventDefault();
  if (link.getAttribute("aria-busy") === "true") return;
  link.setAttribute("aria-busy", "true");
  const label = link.textContent;
  try {
    const url = new URL(link.href);
    url.searchParams.set("fragment", "1");
    const response = await fetch(url, { credentials: "omit" });
    if (!response.ok) throw new Error("Request failed");
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    const first = template.content.querySelector("a");
    const count = template.content.children.length;
    grid.append(template.content);
    const next = response.headers.get("X-Next-Page");
    if (next) link.href = next;
    else link.parentElement?.remove();
    first?.focus({ preventScroll: count === 0 });
  } catch {
    // Fall back to a normal page load.
    window.location.href = link.href;
  } finally {
    link.removeAttribute("aria-busy");
    link.textContent = label;
  }
});

// Share a piece: the system share sheet on phones, otherwise copy the link.
for (const button of document.querySelectorAll<HTMLButtonElement>(
  "button[data-share]",
)) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const url = button.dataset.share!;
    const title = button.dataset.title;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closing the share sheet needs no message.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      const label = button.querySelector("[data-share-label]");
      if (label && button.dataset.copied) {
        const previous = label.textContent;
        label.textContent = button.dataset.copied;
        setTimeout(() => (label.textContent = previous), 2000);
      }
    } catch {
      window.prompt("", url);
    }
  });
}
