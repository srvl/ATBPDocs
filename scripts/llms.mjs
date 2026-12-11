// Writes out/llms.txt (a map of the docs for AI assistants) and a plain Markdown copy of every page at
// /<path>.md. Assistants lift clean Markdown more reliably than the rendered page, and these copies come
// straight from content/, so they never drift from what the HTML says.
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://docs.atbphosting.com'
const ROOT = process.cwd()
const CONTENT = path.join(ROOT, 'content')
const OUT = path.join(ROOT, 'out')

const SECTIONS = [
  ['plans', 'Plans and prices'],
  ['billing', 'Account and billing'],
  ['general', 'General'],
  ['games', 'Games'],
  ['using_the_panel', 'Server panel'],
  ['running_a_server', 'Running a server'],
  ['plugins_and_modifications', 'Plugins and mods'],
  ['other-servers', 'Other servers'],
  ['extras', 'Extras']
]

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : [p]
  })
}

function frontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return [{}, src]
  const data = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/)
    if (kv) data[kv[1]] = kv[2].replace(/^["']|["']$/g, '')
  }
  return [data, src.slice(m[0].length)]
}

// Keeps the words of JSX components and drops the tags; code fences are left untouched because
// placeholders such as <IP> or <PORT> inside them are part of the example.
function toMarkdown(body) {
  const out = []
  let fenced = false
  for (let line of body.replace(/\r\n/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced
      out.push(line)
      continue
    }
    if (fenced) {
      out.push(line)
      continue
    }
    if (/^(import|export)\s/.test(line)) continue
    line = line
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
      .replace(/<(Stock|StockTime)\b[^>]*>([\s\S]*?)<\/\1>/g, '$2')
      .replace(/<\/?(Callout|Tabs\.Tab|Tabs|Steps|Landing|SteamID)\b[^>]*\/?>/g, '')
    if (line.trim() === '' && out.length && out[out.length - 1].trim() === '') continue
    out.push(line)
  }
  return out.join('\n').trim() + '\n'
}

const pages = walk(CONTENT)
  .filter(f => f.endsWith('.mdx'))
  .map(f => {
    const rel = path.relative(CONTENT, f).split(path.sep).join('/').replace(/\.mdx$/, '').replace(/(^|\/)index$/, '')
    const [meta, body] = frontMatter(fs.readFileSync(f, 'utf8'))
    return { rel, title: meta.title || rel, description: meta.description || '', body }
  })
  .sort((a, b) => a.rel.localeCompare(b.rel))

let written = 0
for (const p of pages) {
  if (!p.rel) continue
  const md = `# ${p.title}\n\n> ${p.description}\n\nSource: ${BASE}/${p.rel}/\n\n${toMarkdown(p.body)}`
  const file = path.join(OUT, `${p.rel}.md`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, md)
  written++
}

const lines = [
  '# ATBP Hosting Docs',
  '',
  '> ATBP Hosting runs Minecraft, Hytale, Palworld, FiveM and other game servers in Singapore for players in the Philippines and Southeast Asia, priced in pesos and paid with GCash or Maya.',
  '',
  'Help for ATBP Hosting customers: game servers (Minecraft Java and Bedrock, Hytale, Palworld, FiveM, Terraria, Valheim, Project Zomboid and more), Discord bot hosting, billing in Philippine pesos, and the game panel.',
  '',
  'Live prices and stock come from the store at https://billing.atbphosting.com (machine-readable: https://billing.atbphosting.com/atbp/stock.json). Company site: https://atbphosting.com/llms.txt. Every page below also has a Markdown copy at the same address ending in .md instead of /.',
  ''
]
for (const [dir, label] of SECTIONS) {
  const inSection = pages.filter(p => p.rel === dir || p.rel.startsWith(`${dir}/`))
  if (!inSection.length) continue
  lines.push(`## ${label}`, '')
  for (const p of inSection) lines.push(`- [${p.title}](${BASE}/${p.rel}.md): ${p.description}`)
  lines.push('')
}
const listed = new Set(SECTIONS.map(([d]) => d))
const rest = pages.filter(p => p.rel && !listed.has(p.rel.split('/')[0]))
if (rest.length) {
  lines.push('## Optional', '')
  for (const p of rest) lines.push(`- [${p.title}](${BASE}/${p.rel}.md): ${p.description}`)
  lines.push('')
}
fs.writeFileSync(path.join(OUT, 'llms.txt'), lines.join('\n'))
console.log(`llms.txt: ${pages.length - 1} pages, ${written} Markdown copies`)
