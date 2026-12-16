export const DEFAULT_COUNT = 6
export const MAX_COUNT = 20

export function clampCount(value) {
  const n = Number.isFinite(value) ? Math.floor(value) : DEFAULT_COUNT
  return Math.max(1, Math.min(MAX_COUNT, n))
}

export function buildCliArgs(query, count) {
  return [
    'tool', 'web_search',
    '--json',
    `--query=${String(query ?? '')}`,
    `--count=${clampCount(count)}`,
  ]
}

export function excerpt(value, max = 500) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

export function cleanExcerpt(body) {
  return String(body)
    .replace(/^##\s+\d+\.\s+/gm, '')
    .replace(/\*\*URL\*\*:\s*\S+/gi, '')
    .replace(/\*\*Published\*\*:\s*\S+/gi, '')
    .replace(/\|\s*Published:\s*\S+/gi, '')
    .replace(/^>\s*Source:[^\n]*/gim, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function publishedAtOf(body) {
  const match = String(body).match(/\*\*Published\*\*:\s*(\S+)|\|\s*Published:\s*(\S+)/)
  const value = match?.[1] ?? match?.[2]
  if (!value || value === 'unknown' || !Number.isFinite(Date.parse(value))) return undefined
  return value
}

/**
 * Parse the numbered Markdown list emitted by Magpie's web_search tool.
 * Each result header is `N. Title — URL`; everything until the next numbered
 * header is that result's page excerpt.
 */
export function parseSources(text) {
  const header = /^(\d+)\. (.+) — (https?:\/\/\S+)\s*$/gm
  const matches = [...String(text ?? '').matchAll(header)]
  const seen = new Set()
  const sources = []
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i]
    const url = match[3]
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
    } catch {
      continue
    }
    if (seen.has(url)) continue
    seen.add(url)
    const start = match.index + match[0].length
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length
    const body = text.slice(start, end).trim()
    const clean = cleanExcerpt(body)
    const publishedAt = publishedAtOf(body)
    sources.push({
      url,
      title: match[2].trim(),
      ...clean ? { snippet: excerpt(clean, 500), summary: excerpt(clean, 1600) } : {},
      ...publishedAt ? { publishedAt } : {},
    })
  }
  return sources
}

export function cliResultText(parsed) {
  const blocks = Array.isArray(parsed?.content) ? parsed.content : []
  return blocks
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim()
}

export function cliErrorText(stdout) {
  try {
    const parsed = JSON.parse(stdout)
    if (!parsed || typeof parsed !== 'object') return ''
    return cliResultText(parsed)
  } catch {
    return ''
  }
}

export function parseCliOutput(stdout, createError = (msg) => new Error(msg)) {
  let parsed
  try {
    parsed = JSON.parse(stdout)
  } catch {
    throw createError(`Magpie web search returned invalid JSON: ${excerpt(stdout)}`)
  }
  const text = cliResultText(parsed)
  if (parsed?.isError === true) {
    throw createError(text || 'Magpie web search failed')
  }
  if (!text) return { sources: [], truncated: false }
  const sources = parseSources(text)
  if (!sources.length) {
    return { content: text, sources: [], truncated: false }
  }
  return { sources, truncated: false }
}
