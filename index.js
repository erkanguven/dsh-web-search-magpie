import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { WebError } from '@deepseek-ai/dsh-web'
import { buildCliArgs, cliErrorText, excerpt, parseCliOutput } from './parser.js'

export const name = 'web-search-magpie'
export const inject = ['web']

const PROVIDER_ID = 'magpie-websearch'
const CLI_TIMEOUT_MS = 60_000

const PASS_THROUGH = new Set([
  'PATH', 'PATHEXT', 'SystemRoot', 'SystemDrive', 'WINDIR', 'TEMP', 'TMP',
  'COMSPEC', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'OS',
  'LANG', 'LC_ALL', 'LANGUAGE', 'TMPDIR',
  'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY',
])

function assetName() {
  const platform = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'darwin' : 'linux'
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
  if (platform === 'windows') return `magpie-${platform}-${arch}.exe`
  return `magpie-cli-${platform}-${arch}`
}

function resolveEngine(config = {}) {
  const dshHome = typeof config.dshHome === 'string' && config.dshHome
    ? config.dshHome
    : (process.env.DSH_HOME || path.join(os.homedir(), '.dsh'))
  const dataDir = typeof config.dataDir === 'string' && config.dataDir
    ? config.dataDir
    : path.join(dshHome, 'dsh-magpie-engine')
  const binary = typeof config.binary === 'string' && config.binary
    ? config.binary
    : path.join(dataDir, 'bin', assetName())
  const root = path.join(dataDir, 'magpie')
  const env = {}
  for (const key of Object.keys(process.env)) {
    if (PASS_THROUGH.has(key) || PASS_THROUGH.has(key.toUpperCase())) env[key] = process.env[key]
  }
  const agentHome = path.join(root, 'agent-home')
  Object.assign(env, {
    HOME: agentHome,
    USERPROFILE: agentHome,
    APPDATA: path.join(agentHome, 'AppData', 'Roaming'),
    LOCALAPPDATA: path.join(agentHome, 'AppData', 'Local'),
    XDG_CONFIG_HOME: path.join(root, 'config'),
    XDG_CACHE_HOME: path.join(root, 'cache'),
    XDG_DATA_HOME: path.join(root, 'data'),
    XDG_STATE_HOME: path.join(root, 'state'),
    MAGPIE_NO_SHORTCUT: '1',
  })
  return { binary, env }
}

function runMagpieSearch(engine, query, count, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new WebError('Magpie web search aborted', 'WEB_ABORTED', { cause: signal.reason }))
      return
    }
    execFile(engine.binary, buildCliArgs(query, count), {
      env: engine.env,
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
      timeout: CLI_TIMEOUT_MS,
      signal,
    }, (error, stdout, stderr) => {
      if (signal?.aborted) {
        reject(new WebError('Magpie web search aborted', 'WEB_ABORTED', { cause: signal.reason }))
        return
      }
      if (error) {
        const detail = excerpt(cliErrorText(stdout) || stderr || stdout || error.message, 900)
        reject(new WebError(
          `Magpie web search failed: ${detail}\n\nManage search sources in Magpie: Model workbench → Settings → MODELS → WEB SEARCH → Search APIs. If the engine is not running, open DSH Plugins → Model workbench.`,
          'WEB_PROVIDER_ERROR',
          { cause: error },
        ))
        return
      }
      try {
        resolve(parseCliOutput(stdout, (msg) => new WebError(msg, 'WEB_PROVIDER_ERROR')))
      } catch (parseError) {
        reject(parseError)
      }
    })
  })
}

export function apply(ctx, config = {}) {
  const engine = resolveEngine(config)
  ctx.web.registerSearchProvider({
    id: PROVIDER_ID,
    title: 'Magpie web search',
    description: {
      en: 'Searches the web through the embedded Magpie engine and its configured search APIs. Add, key and order search sources in Magpie: Model workbench → Settings → MODELS → WEB SEARCH → Search APIs. DSH needs no search key; the engine and at least one configured source are required.',
      tr: 'Gömülü Magpie motoru ve yapılandırılmış arama API\'leri üzerinden web arar. Arama kaynaklarını Magpie\'de ekleyin, anahtarlandırın ve sıralayın: Model workbench → Settings → MODELS → WEB SEARCH → Search APIs. DSH\'de arama anahtarı gerekmez; Magpie motoru ve en az bir yapılandırılmış kaynak gerekir.',
    },
    available: () => existsSync(engine.binary),
    ready: async () => existsSync(engine.binary),
    search: (request, signal) => runMagpieSearch(
      engine,
      request.query,
      request.maxResults,
      signal,
    ),
  })
}
