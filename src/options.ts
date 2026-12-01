import "./options.css";

type MessageResult = {
  ok: boolean;
  configured?: boolean;
  error?: string;
};

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`The extension settings page is missing ${selector}.`);
  }
  return element;
}

const form = requireElement<HTMLFormElement>("#token-form");
const tokenInput = requireElement<HTMLInputElement>("#token");
const status = requireElement<HTMLParagraphElement>("#token-status");
const removeButton = requireElement<HTMLButtonElement>("#remove-token");

function showStatus(message: string, isError = false): void {
  status.textContent = message;
  status.dataset.error = String(isError);
}

async function updateTokenStatus(): Promise<void> {
  const result = (await chrome.runtime.sendMessage({ type: "tokenStatus" })) as MessageResult;
  if (!result.ok) {
    showStatus(result.error ?? "Could not read token status.", true);
    return;
  }
  removeButton.hidden = !result.configured;
  showStatus(result.configured ? "A token is saved in this browser." : "No token is saved.");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const token = tokenInput.value.trim();
  if (!token) {
    showStatus("Enter a token before saving.", true);
    return;
  }

  const submitButton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  showStatus("Checking token…");

  try {
    const result = (await chrome.runtime.sendMessage({
      type: "saveToken",
      token
    })) as MessageResult;
    if (!result.ok) {
      showStatus(result.error ?? "Could not save token.", true);
      return;
    }
    tokenInput.value = "";
    removeButton.hidden = false;
    showStatus("Token verified and saved.");
  } catch (error) {
    showStatus(error instanceof Error ? error.message : "Could not save token.", true);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

removeButton.addEventListener("click", async () => {
  removeButton.disabled = true;
  try {
    const result = (await chrome.runtime.sendMessage({ type: "removeToken" })) as MessageResult;
    if (!result.ok) {
      showStatus(result.error ?? "Could not remove token.", true);
      return;
    }
    removeButton.hidden = true;
    showStatus("Saved token removed.");
  } catch (error) {
    showStatus(error instanceof Error ? error.message : "Could not remove token.", true);
  } finally {
    removeButton.disabled = false;
  }
});

void updateTokenStatus().catch((error: unknown) => {
  showStatus(error instanceof Error ? error.message : "Could not read token status.", true);
});
