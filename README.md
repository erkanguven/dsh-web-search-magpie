# dsh-web-search-magpie

Web search provider plugin for DeepSeek Harness (**DSH `0.3` & `0.4`**) backed by the embedded Magpie engine and its configured search APIs. Part of the [`erkanguven/deepseek-harness-docker`](https://github.com/erkanguven/deepseek-harness-docker) ecosystem.

## Features

- Registers `magpie-websearch` (**Magpie web search**) on DSH's `ctx.web` service so the native `web_search` tool queries Magpie directly without exposing duplicate search tools to the model.
- Invokes the embedded Magpie CLI (`magpie tool web_search --json`) using the same isolated `HOME` / `XDG_*` layout as [`erkanguven/dsh-magpie`](https://github.com/erkanguven/dsh-magpie) — automatically discovering Magpie's dynamic gateway port across restarts.
- Passes through `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY` / `NO_PROXY` so searches automatically follow the local URnetwork proxy bridge when enabled.
- Works keyless when paired with keyless Magpie search sources (e.g., AnySearch via `@guotree/magpie-websearch`).
- Zero external runtime npm dependencies.

## Compatibility

| Plugin Version | DSH Version | Node.js |
| :--- | :--- | :--- |
| `v0.1.1` (`main`) | `^0.3.0-rc.1 \|\| ^0.4.0-rc.1` | `>=22` (tested on `24.22.3`) |

## Setup

1. Ensure [`erkanguven/dsh-magpie`](https://github.com/erkanguven/dsh-magpie) and its Magpie engine are installed and running.
2. In Magpie (**Model workbench → Settings → Models → Web search → Search APIs**), add at least one search source.
3. In DSH (**Plugins → Web search and fetch**), select **Magpie web search** as the **Web search provider** and save.

See [`docs/DETAIL.md`](docs/DETAIL.md) for full details.

## Install

```sh
dsh plugin --profile web add github:erkanguven/dsh-web-search-magpie
```

## Testing

```sh
npm test
```

## Ecosystem

- **Main Hub:** [`erkanguven/deepseek-harness-docker`](https://github.com/erkanguven/deepseek-harness-docker)
- **Embedded Engine:** [`erkanguven/dsh-magpie`](https://github.com/erkanguven/dsh-magpie)
