import { readFileSync } from 'node:fs'
import path from 'node:path'

import juice from 'juice'
import { initRenderer } from '../core/renderer'
import { generateCSSVariables } from '../core/theme/cssVariables'
import { postProcessHtml, renderMarkdown } from '../core/utils'

export type PublishThemeName = string

export interface RenderWechatHtmlOptions {
  theme?: PublishThemeName
}

export interface RenderWechatHtmlResult {
  html: string
  readingTime: {
    words: number
    minutes: number
  }
}

export interface PublishThemeMeta {
  id: string
  name: string
  source: 'doocs/md' | 'markdown.com.cn'
}

const themeDir = path.resolve(import.meta.dirname, '../shared/configs/theme-css')
const markdownComCnThemeFile = path.resolve(import.meta.dirname, './themes/markdown-com-cn/themes.json')

function loadCss(filename: string): string {
  return readFileSync(path.join(themeDir, filename), 'utf-8')
}

const baseCssContent = loadCss('base.css')
const themeMap: Record<PublishThemeName, string> = {
  apple: loadCss('apple.css'),
  bytedance: loadCss('bytedance.css'),
  chinese: loadCss('chinese.css'),
  default: loadCss('default.css'),
  grace: loadCss('grace.css'),
  simple: loadCss('simple.css'),
  sports: loadCss('sports.css'),
}
const markdownComCnThemes = loadMarkdownComCnThemes()
const markdownComCnThemeMap = Object.fromEntries(markdownComCnThemes.map(theme => [theme.id, theme.css]))

export function isSupportedTheme(theme: string): boolean {
  return theme in themeMap || theme in markdownComCnThemeMap
}

export function listSupportedThemes(): PublishThemeMeta[] {
  return [
    { id: 'bytedance', name: '字节范', source: 'doocs/md' },
    { id: 'apple', name: '苹果风', source: 'doocs/md' },
    { id: 'sports', name: '运动风', source: 'doocs/md' },
    { id: 'chinese', name: '中国风', source: 'doocs/md' },
    { id: 'default', name: '经典', source: 'doocs/md' },
    { id: 'grace', name: '优雅', source: 'doocs/md' },
    { id: 'simple', name: '简洁', source: 'doocs/md' },
    ...markdownComCnThemes.map(theme => ({
      id: theme.id,
      name: theme.name,
      source: theme.source,
    })),
  ]
}

export async function renderWechatHtml(markdown: string, options: RenderWechatHtmlOptions = {}): Promise<RenderWechatHtmlResult> {
  const renderer = initRenderer()
  const { html: baseHtml, readingTime } = renderMarkdown(markdown, renderer)
  const processedHtml = ensureWechatContainers(postProcessHtml(baseHtml, readingTime, renderer))
  const theme = options.theme ?? 'default'
  const themedHtml = injectThemeStyles(processedHtml, theme)
  const inlinedHtml = inlineThemeStyles(themedHtml)

  return {
    html: inlinedHtml,
    readingTime: {
      words: readingTime.words,
      minutes: readingTime.minutes,
    },
  }
}

function injectThemeStyles(html: string, theme: PublishThemeName): string {
  const rawVariablesCss = generateCSSVariables({
    primaryColor: '#0F4C81',
    fontFamily: '-apple-system-font,BlinkMacSystemFont,Helvetica Neue,PingFang SC,Hiragino Sans GB,Microsoft YaHei UI,Microsoft YaHei,Arial,sans-serif',
    fontSize: '16px',
  })

  const themeCss = themeMap[theme] ?? markdownComCnThemeMap[theme] ?? themeMap.default
  const normalizedCss = normalizeThemeCssSelectors(`${rawVariablesCss}\n\n${baseCssContent}\n\n${themeCss}`)
  const resolvedCss = processCSS(normalizedCss)
  const styleBlock = `<style>\n${resolvedCss}\n</style>\n`
  return styleBlock + html
}

function loadMarkdownComCnThemes(): Array<{
  id: string
  name: string
  source: 'markdown.com.cn'
  css: string
}> {
  const raw = readFileSync(markdownComCnThemeFile, 'utf-8')
  const parsed = JSON.parse(raw) as {
    themes?: Array<{ id?: string, name?: string, source?: string, css?: string }>
  }

  const themes: Array<{
    id: string
    name: string
    source: 'markdown.com.cn'
    css: string
  }> = []
  for (const theme of parsed.themes ?? []) {
    if (theme.id && theme.name && theme.css) {
      themes.push({
        id: theme.id,
        name: theme.name,
        source: 'markdown.com.cn',
        css: theme.css,
      })
    }
  }
  return themes
}

function ensureWechatContainers(html: string): string {
  const niceScoped = html.replace('<section ', '<section id="nice" ')
  return `<div id="output">${niceScoped}</div>`
}

function normalizeThemeCssSelectors(css: string): string {
  return css
    .replace(/#nice\b/g, '#output #nice')
}

function inlineThemeStyles(html: string): string {
  return juice(html, {
    inlinePseudoElements: true,
    preserveImportant: true,
    removeStyleTags: true,
    resolveCSSVariables: false,
  })
}

function processCSS(css: string): string {
  const vars = new Map<string, string>()
  const regex = /--([\w-]+)\s*:\s*([^;}\n]+)/g
  for (const match of css.matchAll(regex)) {
    vars.set(`--${match[1]}`, match[2].trim())
  }

  const varRegex = /var\(\s*(--[\w-]+)\s*(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/g
  let result = css
  let prev = ''
  let iterations = 0
  while (result !== prev && iterations < 10) {
    prev = result
    result = result.replace(varRegex, (_, varName: string, fallback?: string) => {
      const val = vars.get(varName)
      if (val !== undefined) {
        return val
      }
      return fallback ? fallback.trim() : `var(${varName})`
    })
    iterations++
  }

  return result
}
