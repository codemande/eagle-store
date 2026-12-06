import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Pages search engines should know about. Private pages (cart, checkout,
// account, orders, admin) are left out on purpose.
const STATIC_PAGES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/shop', priority: '0.9', changefreq: 'daily' },
  { path: '/about', priority: '0.5', changefreq: 'monthly' },
  { path: '/contact', priority: '0.5', changefreq: 'monthly' },
]

// Writes robots.txt and sitemap.xml into the build (dist/).
// Set VITE_SITE_URL to the live address so the links are absolute.
// Product pages are added when the API (VITE_API_URL) answers during the
// build; if it doesn't, the sitemap still has the main pages.
function seoFiles(env) {
  const site = (env.VITE_SITE_URL || 'https://eagle-store.vercel.app').replace(/\/+$/, '')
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
          '',
          `Sitemap: ${site}/sitemap.xml`,
          '',
        ].join('\n'),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), seoFiles(env)],
  }
})
