import assert from 'node:assert/strict'
import test from 'vitest'

import { renderWechatHtml } from '../src/render/render-wechat.ts'

test('renderWechatHtml keeps doocs/md headings and paragraphs', async () => {
  const result = await renderWechatHtml('# Hello\n\nPlain paragraph.')

  assert.doesNotMatch(result.html, /<style>/)
  assert.match(result.html, /<div id="output"[^>]*>/)
  assert.match(result.html, /<section id="nice"/)
  assert.match(result.html, /<h1[^>]*>Hello<\/h1>/)
  assert.match(result.html, /<p[^>]*>Plain paragraph\.<\/p>/)
  assert.ok(result.readingTime.words >= 2)
})

test('renderWechatHtml applies non-default theme styles', async () => {
  const result = await renderWechatHtml('## Hello\n\nPlain paragraph.', {
    theme: 'grace',
  })

  assert.match(result.html, /<h2[^>]*style="[^"]*border-radius: 8px;[^"]*"/)
  assert.match(result.html, /<p[^>]*style="[^"]*margin:\s*0;[^"]*padding-bottom:\s*1em;[^"]*"/)
})

test('renderWechatHtml applies markdown.com.cn theme styles', async () => {
  const result = await renderWechatHtml('> 引用内容\n\n## Hello', {
    theme: 'markdowncn-orange-heart',
  })

  assert.match(result.html, /<blockquote[^>]*style="[^"]*background: #fff9f9;[^"]*"/)
  assert.match(result.html, /<h2[^>]*style="[^"]*border-bottom: 2px solid rgb\(239, 112, 96\);[^"]*"/)
})

test('renderWechatHtml applies bytedance theme styles', async () => {
  const result = await renderWechatHtml('## Hello\n\n字节风格段落。', {
    theme: 'bytedance',
  })

  assert.match(result.html, /<h2[^>]*style="[^"]*background: linear-gradient\(90deg, #1677ff 0%, #36cfc9 100%\);[^"]*"/)
})

test('renderWechatHtml applies chinese theme styles', async () => {
  const result = await renderWechatHtml('> 引文\n\n## 标题', {
    theme: 'chinese',
  })

  assert.match(result.html, /<blockquote[^>]*style="[^"]*background: #fcf6ed;[^"]*"/)
  assert.match(result.html, /<h2[^>]*style="[^"]*border-left: 6px solid #a63f3f;[^"]*"/)
})

test('renderWechatHtml preserves ordered list markers in article content', async () => {
  const result = await renderWechatHtml('1. 第一项\n2. 第二项')

  assert.match(result.html, /<ol[^>]*>/)
  assert.match(result.html, /<ol[^>]*style="[^"]*list-style:\s*none;[^"]*padding-left:\s*0;[^"]*"/)
  assert.match(result.html, /<li[^>]*style="[^"]*list-style:\s*none;[^"]*display:\s*flex;[^"]*"/)
  assert.match(result.html, /<span class="listitem-marker"[^>]*>1\.<\/span>/)
  assert.match(result.html, /<span class="listitem-marker"[^>]*>2\.<\/span>/)
  assert.match(result.html, /<span class="listitem-content"[^>]*>第一项<\/span>/)
  assert.match(result.html, /<span class="listitem-content"[^>]*>第二项<\/span>/)
})

test('renderWechatHtml preserves unordered list bullets in article content', async () => {
  const result = await renderWechatHtml('- 第一项\n- 第二项', {
    theme: 'markdowncn-orange-heart',
  })

  assert.match(result.html, /<ul[^>]*>/)
  assert.match(result.html, /<ul[^>]*style="[^"]*list-style:\s*none;[^"]*padding-left:\s*0;[^"]*"/)
  assert.match(result.html, /<span class="listitem-marker"[^>]*>•<\/span>/)
  assert.match(result.html, /<span class="listitem-content"[^>]*>第一项<\/span>/)
  assert.match(result.html, /<span class="listitem-content"[^>]*>第二项<\/span>/)
})
