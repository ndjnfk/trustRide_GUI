// "ng build --configuration web" ke baad: har public page ka apna HTML (title, description,
// canonical, H1, links, Organization schema) banata hai. Angular chalte hi H1 wala hissa badal deta hai.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = 'dist/realtime-app/browser'
const { site, pages } = JSON.parse(readFileSync('src/app/seo/seo-pages.json', 'utf8'))
const source = ['index.html', 'index.csr.html'].map((f) => `${dir}/${f}`).find(existsSync)
const base = readFileSync(source, 'utf8')

const schema = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'TrustRides', url: site, logo: `${site}/icons/apple-touch-icon-180.png` })
const nav = Object.entries(pages).map(([path, p]) => `<li><a href="${path}">${p.h1}</a></li>`).join('')

// Angular load hone tak user ko SEO text ki jagah loader dikhe. Angular <app-root> bharte hi ye hat jata hai.
// JS band ho to loader chhup jata hai.
const splash = '<div id="splash" role="status" aria-label="Loading" style="position:fixed;inset:0;z-index:9999;background:#fff;display:flex;align-items:center;justify-content:center"><div style="width:44px;height:44px;border:4px solid #e5e7eb;border-top-color:#2563eb;border-radius:50%;animation:splash-spin .8s linear infinite"></div></div><style>@keyframes splash-spin{to{transform:rotate(360deg)}}</style><noscript><style>#splash{display:none!important}</style></noscript>'

function render(path) {
  const p = pages[path]
  const kw = p.keywords ? `<meta name="keywords" content="${p.keywords}">` : ''
  const head = `<meta name="description" content="${p.description}">${kw}<link rel="canonical" href="${site}${path}"><script type="application/ld+json">${schema}</script>`
  const body = `<app-root>${splash}<main style="padding:24px"><h1>${p.h1}</h1><p>${p.description}</p><nav><ul>${nav}</ul></nav></main></app-root>`
  const out = base
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${p.title}</title>`)
    .replace('</head>', () => `${head}</head>`)
    .replace(/<app-root[^>]*>[\s\S]*?<\/app-root>/, () => body)
  if (!out.includes('<h1>') || !out.includes('rel="canonical"')) throw new Error(`SEO injection failed for ${path}`)
  return out
}

for (const path of Object.keys(pages)) {
  mkdirSync(dir + path, { recursive: true })
  writeFileSync(`${dir}${path}/index.html`, render(path))
}

// "/" = home page. Service worker index.html ka hash check karta hai, isliye wo bhi update.
const home = render('/dashboard')
writeFileSync(`${dir}/index.html`, home)
const swFile = `${dir}/ngsw.json`
if (existsSync(swFile)) {
  const sw = JSON.parse(readFileSync(swFile, 'utf8'))
  sw.hashTable['/index.html'] = createHash('sha1').update(home).digest('hex')
  writeFileSync(swFile, JSON.stringify(sw, null, 2))
}
console.log(`SEO pages written: ${Object.keys(pages).length}`)
