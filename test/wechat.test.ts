import assert from 'node:assert/strict'
import test from 'vitest'

import { createWeChatClient } from '../src/wechat/client.ts'
import { extractImageSources, replaceImageSources } from '../src/wechat/media.ts'

test('getAccessToken caches the stable token response', async () => {
  const requests: Array<{ url: string, init?: RequestInit }> = []
  const client = createWeChatClient({
    appId: 'appid',
    appSecret: 'secret',
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init })
      return Response.json({ access_token: 'token_123', expires_in: 7200 })
    },
  })

  const first = await client.getAccessToken()
  const second = await client.getAccessToken()

  assert.equal(first, 'token_123')
  assert.equal(second, 'token_123')
  assert.equal(requests.length, 1)
  assert.equal(requests[0]?.url, 'https://api.weixin.qq.com/cgi-bin/stable_token')
})

test('createDraft posts a single rendered article payload', async () => {
  const requests: Array<{ url: string, init?: RequestInit }> = []
  const client = createWeChatClient({
    appId: 'appid',
    appSecret: 'secret',
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init })
      if (String(url).includes('/stable_token')) {
        return Response.json({ access_token: 'token_123', expires_in: 7200 })
      }
      return Response.json({ media_id: 'draft_001' })
    },
  })

  const mediaId = await client.createDraft({
    title: 'Hello',
    content: '<h1>Hello</h1>',
    digest: 'Summary',
    thumbMediaId: 'thumb_001',
  })

  assert.equal(mediaId, 'draft_001')
  assert.equal(requests.length, 2)
  assert.match(requests[1]?.url ?? '', /\/cgi-bin\/draft\/add\?access_token=token_123$/)
  assert.deepEqual(JSON.parse(String(requests[1]?.init?.body)), {
    articles: [
      {
        title: 'Hello',
        content: '<h1>Hello</h1>',
        digest: 'Summary',
        thumb_media_id: 'thumb_001',
      },
    ],
  })
})

test('submitPublish posts media id to freepublish endpoint', async () => {
  const requests: Array<{ url: string, init?: RequestInit }> = []
  const client = createWeChatClient({
    appId: 'appid',
    appSecret: 'secret',
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init })
      if (String(url).includes('/stable_token')) {
        return Response.json({ access_token: 'token_123', expires_in: 7200 })
      }
      return Response.json({ publish_id: 'publish_001', msg_data_id: '42' })
    },
  })

  const result = await client.submitPublish('draft_001')

  assert.equal(result.publish_id, 'publish_001')
  assert.match(requests[1]?.url ?? '', /\/cgi-bin\/freepublish\/submit\?access_token=token_123$/)
  assert.deepEqual(JSON.parse(String(requests[1]?.init?.body)), {
    media_id: 'draft_001',
  })
})

test('uploadMaterialImage posts form data to material endpoint', async () => {
  const requests: Array<{ url: string, init?: RequestInit }> = []
  const client = createWeChatClient({
    appId: 'appid',
    appSecret: 'secret',
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init })
      if (String(url).includes('/stable_token')) {
        return Response.json({ access_token: 'token_123', expires_in: 7200 })
      }
      return Response.json({ media_id: 'thumb_001' })
    },
  })

  const mediaId = await client.uploadMaterialImage(new Blob(['abc'], { type: 'image/png' }), 'cover.png')

  assert.equal(mediaId, 'thumb_001')
  assert.match(requests[1]?.url ?? '', /\/cgi-bin\/material\/add_material\?access_token=token_123&type=image$/)
  assert.ok(requests[1]?.init?.body instanceof FormData)
})

test('extractImageSources and replaceImageSources rewrite unique image urls', async () => {
  const html = '<p><img src="https://a.test/1.png"></p><img src="https://a.test/1.png"><img src="https://b.test/2.png">'
  const sources = extractImageSources(html)

  assert.deepEqual(sources, ['https://a.test/1.png', 'https://b.test/2.png'])

  const replaced = await replaceImageSources(html, async (source) => {
    return `https://cdn.test/${source.split('/').pop()}`
  })

  assert.match(replaced, /https:\/\/cdn\.test\/1\.png/)
  assert.match(replaced, /https:\/\/cdn\.test\/2\.png/)
})
