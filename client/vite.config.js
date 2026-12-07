import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Public pages for the sitemap; private pages are excluded on purpose.
const STATIC_PAGES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/shop', priority: '0.9', changefreq: 'daily' },
  { path: '/about', priority: '0.5', changefreq: 'monthly' },
  { path: '/contact', priority: '0.5', changefreq: 'monthly' },
]

const DEFAULT_SITE_URL = 'https://eagle-store-bv6e.vercel.app'
const siteUrl = (env) => (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '')

// Link previews (Facebook, LinkedIn, Slack...) don't run JavaScript, so the
// absolute URLs in index.html are filled in here.
function siteUrlInHtml(env) {
  return {
    name: 'eagle-site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl(env)),
  }
}

// Emits robots.txt and sitemap.xml. Product URLs are included when
// VITE_API_URL is reachable at build time.
function seoFiles(env) {
  const site = siteUrl(env)
  const api = (env.VITE_API_URL || '').replace(/\/+$/, '')

  async function productPaths() {
    if (!api) return []
    try {
      const res = await fetch(`${api}/api/v1/products`, { signal: AbortSignal.timeout(5000) })
      const body = await res.json()
      return (body.data || [])
        .filter((p) => p.slug)
        .map((p) => ({ path: `/product/${encodeURIComponent(p.slug)}`, priority: '0.8', changefreq: 'weekly' }))
    } catch {
      console.warn('[seo] Could not reach the API, so the sitemap lists only the main pages.')
      return []
    }
  }

  return {
    name: 'eagle-seo-files',
    apply: 'build',
    async generateBundle() {
      const today = new Date().toISOString().slice(0, 10)
      const pages = [...STATIC_PAGES, ...(await productPaths())]
      const urls = pages
        .map((p) => `  <url>\n    <loc>${site}${p.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`)
        .join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /account',
          'Disallow: /orders',
          'Disallow: /order/',
          'Disallow: /checkout',
          'Disallow: /cart',
          'Disallow: /verify-email/',
          'Disallow: /reset-password',
          '',
          `Sitemap: ${site}/sitemap.xml`,
          '',
        ].join('\n'),
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), siteUrlInHtml(env), seoFiles(env)],
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.test.{js,jsx}'],
      css: false,
    },
  }
})
