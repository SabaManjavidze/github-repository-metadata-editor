import { validateTopics } from "./metadata";

const TOKEN_KEY = "githubFineGrainedToken";
const API_ROOT = "https://api.github.com";
const API_VERSION = "2022-11-28";

type RepoAddress = {
  owner: string;
  repo: string;
};

type RepoMetadata = {
  description: string | null;
  homepage: string | null;
  topics: string[];
};

type ExtensionMessage =
  | { type: "tokenStatus" }
  | { type: "saveToken"; token: string }
  | { type: "removeToken" }
  | ({ type: "getRepoMetadata" } & RepoAddress)
  | ({ type: "saveRepoMetadata"; metadata: RepoMetadata } & RepoAddress);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asRepoAddress(value: Record<string, unknown>): RepoAddress {
  const { owner, repo } = value;
  if (
    typeof owner !== "string" ||
    typeof repo !== "string" ||
    !/^[A-Za-z0-9_.-]+$/.test(owner) ||
    !/^[A-Za-z0-9_.-]+$/.test(repo)
  ) {
    throw new Error("The repository address is invalid.");
  }
  return { owner, repo };
}

async function getToken(): Promise<string> {
  const stored = await chrome.storage.local.get(TOKEN_KEY);
  const token = stored[TOKEN_KEY];
  if (typeof token !== "string" || !token) {
    throw new Error("Set up a fine-grained personal access token in the extension settings first.");
  }
  return token;
}

async function githubRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      ...init.headers
    }
  });

  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`.trim();
    const responseText = await response.text();
    if (responseText) {
      try {
        const body: unknown = JSON.parse(responseText);
        if (isRecord(body) && typeof body.message === "string") {
          detail = body.message;
        }
      } catch {
        detail = `${detail}: ${responseText.slice(0, 200)}`;
      }
    }
    throw new Error(`GitHub API error: ${detail}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function repoPath({ owner, repo }: RepoAddress): string {
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

async function handleMessage(message: ExtensionMessage): Promise<unknown> {
  switch (message.type) {
    case "tokenStatus": {
      const stored = await chrome.storage.local.get(TOKEN_KEY);
      return { ok: true, configured: typeof stored[TOKEN_KEY] === "string" };
    }
    case "saveToken": {
      if (typeof message.token !== "string" || !message.token.trim()) {
        throw new Error("Enter a token before saving.");
      }
      const token = message.token.trim();
      await githubRequest("/rate_limit", token);
      await chrome.storage.local.set({ [TOKEN_KEY]: token });
      return { ok: true };
    }
    case "removeToken":
      await chrome.storage.local.remove(TOKEN_KEY);
      return { ok: true };
    case "getRepoMetadata": {
      const address = asRepoAddress(message);
      const token = await getToken();
      const repository = await githubRequest<{
        description: string | null;
        homepage: string | null;
        topics?: string[];
      }>(repoPath(address), token);
      return {
        ok: true,
        metadata: {
          description: repository.description ?? "",
          homepage: repository.homepage ?? "",
          topics: repository.topics ?? []
        }
      };
    }
    case "saveRepoMetadata": {
      const address = asRepoAddress(message);
      const { metadata } = message;
      if (
        !isRecord(metadata) ||
        (metadata.description !== null && typeof metadata.description !== "string") ||
        (metadata.homepage !== null && typeof metadata.homepage !== "string") ||
        !Array.isArray(metadata.topics) ||
        !metadata.topics.every((topic) => typeof topic === "string")
      ) {
        throw new Error("The metadata values are invalid.");
      }

      const topicError = validateTopics(metadata.topics);
      if (topicError) {
        throw new Error(topicError);
      }

      const token = await getToken();
      await githubRequest(repoPath(address), token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: metadata.description,
          homepage: metadata.homepage
        })
      });

      try {
        await githubRequest(`${repoPath(address)}/topics`, token, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ names: metadata.topics })
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Unknown error";
        throw new Error(`Description and website were saved, but topics were not: ${reason}`);
      }

      return { ok: true };
    }
  }
}

function parseMessage(message: unknown): ExtensionMessage {
  if (!isRecord(message) || typeof message.type !== "string") {
    throw new Error("The extension request is invalid.");
  }
  return message as ExtensionMessage;
}

chrome.runtime.onMessage.addListener((rawMessage, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) {
    return;
  }

  void (async () => {
    try {
      const result = await handleMessage(parseMessage(rawMessage));
      sendResponse(result);
    } catch (error) {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : "An unexpected error occurred."
      });
    }
  })();

  return true;
});
