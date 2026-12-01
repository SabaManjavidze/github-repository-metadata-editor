# GitHub Repository Metadata Editor

A Chrome Manifest V3 extension for editing repository descriptions, website URLs, and topics from a GitHub user's repositories tab.

## Screenshots

![Repository card](./public/card.png)

![Repositories list](./public/repos-redacted.png)

![Metadata editor](./public/modal.png)

## Requirements

- Node.js and npm for building.
- Chrome.
- A fine-grained personal access token scoped to the repositories you want to edit, with **Administration: read and write** repository permission.

## Build

```sh
npm install
npm test
npm run build
```

The extension is generated in `dist/`. In Chrome, open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the `dist` directory.

Open the extension's options page and save your fine-grained token. The extension verifies it with GitHub before storing it in Chrome's local extension storage. The token is only used by the extension service worker for requests to `api.github.com`; it is not inserted into the GitHub page.

Visit **Your repositories** (`github.com/repositories`), a GitHub profile's **Repositories** tab (`github.com/<user>?tab=repositories`), or a profile overview's **Pinned** section to find an **Edit** icon next to repositories. The extension can only update repositories allowed by the token.
