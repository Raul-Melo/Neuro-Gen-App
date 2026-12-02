// Gera docs/manual_usuario.pdf a partir de docs/manual_usuario.md
// Usa 'marked' (instalado em TEMP) para Markdown→HTML e o Chromium do Playwright para HTML→PDF.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DOCS = path.resolve(__dirname, '../../docs')
const MD = path.join(DOCS, 'manual_usuario.md')
const PDF = path.join(DOCS, 'manual_usuario.pdf')
const HTML = path.join(DOCS, '.manual-build.html')

const markedPath = path.join(process.env.TEMP || process.env.TMP, 'ng-pdf', 'node_modules', 'marked', 'lib', 'marked.esm.js')
const { marked } = await import(pathToFileURL(markedPath).href)

marked.setOptions({ gfm: true, breaks: false })
let body = marked.parse(readFileSync(MD, 'utf8'))
// Resolve caminhos relativos de imagem para file:// absolutos
body = body.replace(/(src|href)="assets\//g, (_m, a) => `${a}="${pathToFileURL(path.join(DOCS, 'assets')).href}/`)

const css = `
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', 'DM Sans', Arial, sans-serif; color: #1e293b; font-size: 11pt; line-height: 1.55; }
  h1 { font-size: 24pt; color: #4f46e5; border-bottom: 3px solid #7c3aed; padding-bottom: 8px; }
  h2 { font-size: 16pt; color: #4338ca; margin-top: 26px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; page-break-after: avoid; }
  h3 { font-size: 13pt; color: #6d28d9; margin-top: 18px; page-break-after: avoid; }
  a { color: #7c3aed; text-decoration: none; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 10pt; page-break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 9px; text-align: left; vertical-align: top; }
  th { background: #ede9fe; color: #4338ca; }
  tr:nth-child(even) td { background: #f8fafc; }
  code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 9.5pt; }
  blockquote { border-left: 4px solid #a855f7; background: #faf5ff; margin: 12px 0; padding: 8px 14px; color: #475569; border-radius: 0 6px 6px 0; }
  img { max-width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; margin: 6px 0; box-shadow: 0 2px 8px rgba(0,0,0,.08); page-break-inside: avoid; }
  hr { border: none; border-top: 1px solid #e2e8f0; margin: 22px 0; }
  p { page-break-inside: avoid; }
  ul, ol { padding-left: 22px; }
`

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`
writeFileSync(HTML, html, 'utf8')

const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto(pathToFileURL(HTML).href, { waitUntil: 'networkidle' })
await page.pdf({
  path: PDF, format: 'A4', printBackground: true,
  margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font-size:8pt;color:#94a3b8;text-align:center;">Neuro-Gen — Manual do Usuário · página <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
})
await browser.close()
console.log('PDF gerado:', PDF)
