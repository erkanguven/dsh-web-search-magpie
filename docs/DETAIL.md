# Magpie web search

This bundle registers a DeepSeek Harness web search provider backed by the
embedded Magpie engine. It does not add a model provider, a Magpie plugin, or a
fetch replacement.

The provider id is `magpie-websearch`. After setup, the native `web_search`
tool asks Magpie for results.

## Setup

1. Install the `dsh-magpie` DSH plugin and its Magpie engine. Start the engine.
2. Open **Model workbench** in DSH and go to **Settings → MODELS → WEB
   SEARCH → Search APIs**. Add at least one source. Leave the API key empty for
   a keyless source such as AnySearch or Parallel from
   `@guotree/magpie-websearch`; paste a provider key when the source requires
   one. Keys, source order and quotas stay in Magpie.
3. In **Plugins > Web search and fetch**, select **Magpie web search** under
   Web search provider and save.
4. Open a new DSH session and ask the agent to use `web_search`.

This bundle registers only the DSH web-search provider. It does not install
Magpie, create search sources, or store search API keys.

Example:

```text
web_search({ queries: ["deepseek harness web search"] })
```

## Requirements

- The `dsh-magpie` DSH plugin is installed and its Magpie engine exists under
  `$DSH_HOME/dsh-magpie-engine`.
- The Magpie engine is running.
- Magpie has at least one search API configured under **Model workbench →
  Settings → MODELS → WEB SEARCH → Search APIs**. The `magpie-websearch`
  Magpie plugin can provide keyless APIs such as AnySearch, Keenable, Parallel
  and TinyFish.

The provider invokes the Magpie CLI's `tool web_search` command. It therefore
uses Magpie's current gateway address from its configuration and does not pin
the engine's random gateway port.

Search failures surface Magpie's own message (for example a provider quota
error) followed by the path to Magpie's search-source settings and the engine
check page.

Installation and searching are separate: this plugin only exposes the search
provider. DeepSeek Harness's native fetch tool keeps using the selected Web
fetch provider (for example Direct fetch).

## Result mapping

Magpie's `web_search` tool answers with a numbered Markdown list. The provider
reads each result's title, URL and page excerpt into DeepSeek Harness sources.
If Magpie returns text without recognizable numbered results, that text is
returned as the optional provider content. Provider failures surface as a
structured error from the web seam.
