type Metadata = {
  description: string;
  homepage: string;
  topics: string[];
};

type MessageResponse = {
  ok: boolean;
  metadata?: Metadata;
  error?: string;
};

export {};

function isRepositoryListPage(): boolean {
  const url = new URL(location.href);
  const segments = url.pathname.split("/").filter(Boolean);
  return (
    (segments.length === 1 && segments[0] === "repositories") ||
    (segments.length === 1 && url.searchParams.get("tab") === "repositories")
  );
}

function isProfileOverviewPage(): boolean {
  const url = new URL(location.href);
  const segments = url.pathname.split("/").filter(Boolean);
  const tab = url.searchParams.get("tab");
  return (
    segments.length === 1 &&
    segments[0] !== "repositories" &&
    (tab === null || tab === "overview")
  );
}

function getPinnedRepositoriesContainer(): Element | null {
  const heading = Array.from(
    document.querySelectorAll<HTMLHeadingElement>("main h2"),
  ).find((element) => element.textContent?.trim().startsWith("Pinned"));
  return heading?.closest(".js-pinned-items-reorder-container") ?? null;
}

function getRepositoryAddress(
  anchor: HTMLAnchorElement,
): { owner: string; repo: string } | null {
  const url = new URL(anchor.href, location.origin);
  if (url.origin !== location.origin) return null;
  const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/?$/);
  if (!match || match[1].toLowerCase() === "topics") return null;
  return { owner: match[1], repo: match[2] };
}

function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function sendMessage(message: unknown): Promise<MessageResponse> {
  return chrome.runtime.sendMessage(message) as Promise<MessageResponse>;
}

function addEditor(
  anchor: HTMLAnchorElement,
  owner: string,
  repo: string,
): void {
  const parent = anchor.parentElement;
  const pinnedCard = anchor.closest(".pinned-item-list-item-content");
  const visibilityTag = Array.from(
    pinnedCard?.querySelectorAll<HTMLElement>(".Label") ?? [],
  ).find((label) =>
    /^(public|private|internal)$/i.test(label.textContent?.trim() ?? ""),
  );
  const insertionParent = visibilityTag?.parentElement ?? parent;
  if (
    !parent ||
    !insertionParent ||
    Array.from(
      insertionParent.querySelectorAll<HTMLElement>(
        ":scope > [data-gh-metadata-editor]",
      ),
    ).some((element) => element.dataset.ghMetadataEditor === `${owner}/${repo}`)
  ) {
    return;
  }

  const host = createElement("span");
  host.dataset.ghMetadataEditor = `${owner}/${repo}`;
  host.style.cssText =
    "display:inline-flex;margin-left:4px;vertical-align:middle";
  const shadow = host.attachShadow({ mode: "open" });
  const style = createElement("style");
  style.textContent = `
    :host { font-family: var(--fontStack-sansSerif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif); font-size: 12px; line-height: 20px; }
    button, input, textarea { font: inherit; }
    button { box-sizing: border-box; font-weight: 500; cursor: pointer; }
    .edit { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; padding: 0; color: var(--fgColor-muted, #656d76); background: transparent; border: 0; border-radius: 6px; }
    .edit:hover { color: var(--fgColor-default, #1f2328); background: var(--button-default-bgColor-hover, #f3f4f6); }
    .edit svg { display: block; width: 14px; height: 14px; }
    .edit:focus-visible { outline: 2px solid var(--focus-outlineColor, #0969da); outline-offset: 2px; }
    .overlay { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; padding: 20px; background: rgb(1 4 9 / 55%); }
    .overlay[hidden] { display: none; }
    .dialog { box-sizing: border-box; width: min(100%, 480px); max-height: 90vh; overflow: auto; padding: 24px; color: var(--fgColor-default, #1f2328); background: var(--overlay-bgColor, var(--bgColor-default, #fff)); border: 1px solid var(--overlay-borderColor, var(--borderColor-default, #d0d7de)); border-radius: 12px; box-shadow: var(--overlay-shadow, 0 8px 24px rgb(1 4 9 / 20%)); font-size: 14px; line-height: 20px; }
    h2 { margin: 0 0 16px; padding-bottom: 16px; color: var(--fgColor-default, #1f2328); border-bottom: 1px solid var(--borderColor-default, #d0d7de); font-size: 20px; font-weight: 600; line-height: 1.25; }
    label { display: block; margin: 14px 0 6px; color: var(--fgColor-default, #1f2328); font-weight: 600; }
    input, textarea { box-sizing: border-box; width: 100%; padding: 6px 12px; color: var(--control-fgColor-rest, var(--fgColor-default, #1f2328)); background: var(--control-bgColor-rest, var(--bgColor-default, #fff)); border: 1px solid var(--control-borderColor-rest, var(--borderColor-default, #d0d7de)); border-radius: 6px; box-shadow: var(--control-shadow-resting, inset 0 1px 0 rgb(208 215 222 / 20%)); }
    input::placeholder, textarea::placeholder { color: var(--control-fgColor-placeholder, var(--fgColor-muted, #656d76)); }
    input:focus, textarea:focus { border-color: var(--focus-outlineColor, #0969da); outline: 2px solid var(--focus-outlineColor, #0969da); outline-offset: -2px; }
    textarea { min-height: 72px; resize: vertical; }
    .hint { margin: 5px 0 0; color: var(--fgColor-muted, #656d76); font-size: 12px; }
    .status { min-height: 20px; margin: 12px 0 0; color: var(--fgColor-muted, #656d76); }
    .status[data-error="true"] { color: var(--fgColor-danger, #cf222e); }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--borderColor-default, #d0d7de); }
    .actions button { min-height: 32px; padding: 5px 16px; color: var(--button-default-fgColor-rest, var(--fgColor-default, #1f2328)); background: var(--button-default-bgColor-rest, #f6f8fa); border: 1px solid var(--button-default-borderColor-rest, var(--borderColor-default, #d0d7de)); border-radius: 6px; box-shadow: var(--button-default-shadow-resting, 0 1px 0 rgb(31 35 40 / 4%)); }
    .actions button:hover { background: var(--button-default-bgColor-hover, #f3f4f6); }
    .actions .save { color: var(--button-primary-fgColor-rest, #fff); background: var(--button-primary-bgColor-rest, #1f883d); border-color: var(--button-primary-borderColor-rest, var(--button-primary-bgColor-rest, #1f883d)); box-shadow: var(--button-primary-shadow-resting, 0 1px 0 rgb(31 35 40 / 10%)); }
    .actions .save:hover { background: var(--button-primary-bgColor-hover, #1a7f37); }
    .save:disabled, .edit:disabled { cursor: wait; opacity: .65; }
  `;

  const editButton = createElement("button", "edit");
  editButton.type = "button";
  editButton.setAttribute("aria-label", `Edit metadata for ${owner}/${repo}`);
  editButton.title = `Edit metadata for ${owner}/${repo}`;
  const editIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  editIcon.setAttribute("viewBox", "0 0 16 16");
  editIcon.setAttribute("width", "16");
  editIcon.setAttribute("height", "16");
  editIcon.setAttribute("fill", "currentColor");
  editIcon.setAttribute("aria-hidden", "true");
  editIcon.setAttribute("focusable", "false");
  const editIconPath = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "path",
  );
  editIconPath.setAttribute(
    "d",
    "M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.5 8.5a1.75 1.75 0 0 1-.742.438l-3.5 1a.75.75 0 0 1-.927-.927l1-3.5a1.75 1.75 0 0 1 .438-.742l8.671-8.329Zm1.414 1.06a.25.25 0 0 0-.354 0L3.402 10.926a.25.25 0 0 0-.063.106l-.628 2.197 2.197-.628a.249.249 0 0 0 .106-.063l8.671-8.329a.25.25 0 0 0 0-.354l-1.086-1.086Z",
  );
  editIcon.append(editIconPath);
  editButton.append(editIcon);
  const overlay = createElement("div", "overlay");
  overlay.hidden = true;
  const form = createElement("form", "dialog");
  form.setAttribute("role", "dialog");
  form.setAttribute("aria-modal", "true");
  form.setAttribute("aria-labelledby", "dialog-title");
  const title = createElement("h2", undefined, `Edit ${owner}/${repo}`);
  title.id = "dialog-title";

  const descriptionLabel = createElement("label", undefined, "Description");
  descriptionLabel.htmlFor = "repo-description";
  const description = createElement("textarea");
  description.id = "repo-description";
  description.maxLength = 350;

  const homepageLabel = createElement("label", undefined, "Website URL");
  homepageLabel.htmlFor = "repo-homepage";
  const homepage = createElement("input");
  homepage.id = "repo-homepage";
  homepage.type = "url";
  homepage.placeholder = "https://example.com";

  const topicsLabel = createElement("label", undefined, "Topics");
  topicsLabel.htmlFor = "repo-topics";
  const topics = createElement("textarea");
  topics.id = "repo-topics";
  topics.placeholder = "typescript, browser-extension";
  const topicsHint = createElement(
    "p",
    "hint",
    "Separate topics with commas or new lines.",
  );
  const status = createElement("p", "status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = createElement("div", "actions");
  const cancelButton = createElement("button", undefined, "Cancel");
  cancelButton.type = "button";
  const saveButton = createElement("button", "save", "Save changes");
  saveButton.type = "submit";
  actions.append(cancelButton, saveButton);
  form.append(
    title,
    descriptionLabel,
    description,
    homepageLabel,
    homepage,
    topicsLabel,
    topics,
    topicsHint,
    status,
    actions,
  );
  overlay.append(form);
  shadow.append(style, editButton, overlay);

  function closeDialog(): void {
    overlay.hidden = true;
    editButton.focus();
  }

  function stopPageKeyboardShortcuts(event: KeyboardEvent): void {
    if (!overlay.hidden) event.stopPropagation();
  }

  function handleDialogKeydown(event: KeyboardEvent): void {
    if (overlay.hidden) return;
    event.stopPropagation();

    if (event.key === "Escape") {
      event.preventDefault();
      closeDialog();
      return;
    }

    if (event.key !== "Tab") return;
    const focusable = Array.from(
      form.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), textarea:not(:disabled)",
      ),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }

    const activeElement = shadow.activeElement;
    if (event.shiftKey && activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      (activeElement === last || !form.contains(activeElement))
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  form.addEventListener("keydown", handleDialogKeydown);
  form.addEventListener("keypress", stopPageKeyboardShortcuts);
  form.addEventListener("keyup", stopPageKeyboardShortcuts);

  function showStatus(message: string, isError = false): void {
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  async function loadMetadata(): Promise<void> {
    saveButton.disabled = true;
    description.value = "";
    homepage.value = "";
    topics.value = "";
    showStatus("Loading repository metadata…");
    try {
      const response = await sendMessage({
        type: "getRepoMetadata",
        owner,
        repo,
      });
      if (!response.ok || !response.metadata) {
        showStatus(
          response.error ?? "Could not load repository metadata.",
          true,
        );
        return;
      }
      description.value = response.metadata.description;
      homepage.value = response.metadata.homepage;
      topics.value = response.metadata.topics.join(", ");
      showStatus("");
      saveButton.disabled = false;
      description.focus();
    } catch (error) {
      showStatus(
        error instanceof Error
          ? error.message
          : "Could not load repository metadata.",
        true,
      );
    }
  }

  editButton.addEventListener("click", () => {
    overlay.hidden = false;
    description.focus();
    void loadMetadata();
  });
  cancelButton.addEventListener("click", closeDialog);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeDialog();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const parsedTopics: string[] = [];
    const seenTopics = new Set<string>();
    for (const rawTopic of topics.value.split(/[,\n]/)) {
      const topic = rawTopic.trim();
      const key = topic.toLowerCase();
      if (topic && !seenTopics.has(key)) {
        seenTopics.add(key);
        parsedTopics.push(topic);
      }
    }
    const metadata: Metadata = {
      description: description.value.trim(),
      homepage: homepage.value.trim(),
      topics: parsedTopics,
    };

    saveButton.disabled = true;
    showStatus("Saving changes…");
    try {
      const response = await sendMessage({
        type: "saveRepoMetadata",
        owner,
        repo,
        metadata: {
          description: metadata.description || null,
          homepage: metadata.homepage || null,
          topics: metadata.topics,
        },
      });
      if (!response.ok) {
        showStatus(
          response.error ?? "Could not save repository metadata.",
          true,
        );
        return;
      }
      showStatus("Metadata saved.");
    } catch (error) {
      showStatus(
        error instanceof Error
          ? error.message
          : "Could not save repository metadata.",
        true,
      );
    } finally {
      saveButton.disabled = false;
    }
  });

  if (visibilityTag) {
    visibilityTag.insertAdjacentElement("afterend", host);
  } else {
    parent.append(host);
  }
}

function removeEditorsOutside(container: ParentNode): void {
  document
    .querySelectorAll<HTMLElement>("[data-gh-metadata-editor]")
    .forEach((editor) => {
      if (!container.contains(editor)) editor.remove();
    });
}

function scanRepositoryLinks(container: ParentNode): void {
  for (const anchor of container.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const address = getRepositoryAddress(anchor);
    if (address) addEditor(anchor, address.owner, address.repo);
  }
}

function scanPage(): void {
  if (isRepositoryListPage()) {
    const main = document.querySelector("main");
    if (main) {
      removeEditorsOutside(main);
      scanRepositoryLinks(main);
    }
    return;
  }

  if (isProfileOverviewPage()) {
    const pinnedContainer = getPinnedRepositoriesContainer();
    if (pinnedContainer) {
      removeEditorsOutside(pinnedContainer);
      scanRepositoryLinks(pinnedContainer);
    } else {
      document
        .querySelectorAll("[data-gh-metadata-editor]")
        .forEach((element) => element.remove());
    }
    return;
  }

  document
    .querySelectorAll("[data-gh-metadata-editor]")
    .forEach((element) => element.remove());
}

const observer = new MutationObserver(scanPage);
observer.observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("turbo:load", scanPage);
document.addEventListener("turbo:render", scanPage);
document.addEventListener("pjax:end", scanPage);
window.addEventListener("popstate", scanPage);
scanPage();
