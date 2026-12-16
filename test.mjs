import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCliArgs, clampCount, cleanExcerpt, parseCliOutput, parseSources } from './parser.js'

test('buildCliArgs uses --query= and --count= so leading dashes are never parsed as flags', () => {
  assert.deepEqual(buildCliArgs('-site:reddit.com deepseek harness', 9), [
    'tool', 'web_search', '--json', '--query=-site:reddit.com deepseek harness', '--count=9',
  ])
  assert.equal(clampCount(0), 1)
  assert.equal(clampCount(999), 20)
  assert.equal(clampCount(undefined), 6)
})

test('cleanExcerpt strips > Source: only to end of line, preserving body text without headings', () => {
  const body = '> Source: anysearch\nDeepSeek Harness is an extensible coding agent.\n**Published**: 2026-12-10'
  assert.equal(cleanExcerpt(body), 'DeepSeek Harness is an extensible coding agent.')
})

test('parseSources extracts numbered results, deduplicates URLs, and rejects non-http protocols', () => {
  const md = [
    '1. First Result — https://example.com/a',
    '> Source: anysearch',
    'Summary for first result | Published: 2026-12-15',
    '',
    '2. Duplicate URL — https://example.com/a',
    'Should be skipped',
    '',
    '3. Bad Protocol — javascript:alert(1)',
    'Should be skipped',
    '',
    '4. Second — Title — https://example.com/b',
    'Body for second result',
  ].join('\n')

  const sources = parseSources(md)
  assert.equal(sources.length, 2)
  assert.equal(sources[0].title, 'First Result')
  assert.equal(sources[0].url, 'https://example.com/a')
  assert.equal(sources[0].publishedAt, '2026-12-15')
  assert.equal(sources[0].snippet, 'Summary for first result')
  assert.equal(sources[1].title, 'Second — Title')
  assert.equal(sources[1].url, 'https://example.com/b')
  assert.equal(sources[1].snippet, 'Body for second result')
})

test('parseCliOutput handles structured sources, raw fallback text, errors, and invalid JSON', () => {
  const okJson = JSON.stringify({
    content: [{ type: 'text', text: '1. Hello — https://example.org/hello\nWorld excerpt' }],
  })
  const ok = parseCliOutput(okJson)
  assert.equal(ok.sources.length, 1)
  assert.equal(ok.sources[0].url, 'https://example.org/hello')

  const fallback = parseCliOutput(JSON.stringify({
    content: [{ type: 'text', text: 'Plain unformatted answer from provider' }],
  }))
  assert.equal(fallback.sources.length, 0)
  assert.equal(fallback.content, 'Plain unformatted answer from provider')

  assert.throws(() => parseCliOutput('not-json'), /invalid JSON/)
  assert.throws(() => parseCliOutput(JSON.stringify({ isError: true, content: [{ type: 'text', text: 'quota exceeded' }] })), /quota exceeded/)
})
