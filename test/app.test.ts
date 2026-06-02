import assert from 'node:assert/strict'
import test from 'vitest'

import { createPublishApp, startPublishServer } from '../src/app.ts'

test('POST /jobs rejects empty markdown', async () => {
  const app = createPublishApp({
    createJobId: () => 'job_123',
  })

  const response = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '   ' }),
  }))

  assert.equal(response.status, 400)
  assert.equal(await response.text(), '{"error":"markdown is required"}')
})

test('POST /jobs accepts valid markdown', async () => {
  let enqueued: { jobId: string, input: { markdown: string, theme?: string } } | undefined
  const app = createPublishApp({
    createJobId: () => 'job_123',
    enqueueJob: async (job) => {
      enqueued = job
    },
  })

  const response = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello', theme: 'grace' }),
  }))

  assert.equal(response.status, 202)
  assert.equal(await response.text(), '{"jobId":"job_123","status":"queued"}')
  assert.deepEqual(enqueued, {
    jobId: 'job_123',
    input: { markdown: '# hello', theme: 'grace' },
  })
})

test('POST /jobs accepts markdown.com.cn theme ids', async () => {
  let enqueued: { jobId: string, input: { markdown: string, theme?: string } } | undefined
  const app = createPublishApp({
    createJobId: () => 'job_124',
    enqueueJob: async (job) => {
      enqueued = job
    },
  })

  const response = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello', theme: 'markdowncn-orange-heart' }),
  }))

  assert.equal(response.status, 202)
  assert.deepEqual(enqueued, {
    jobId: 'job_124',
    input: { markdown: '# hello', theme: 'markdowncn-orange-heart' },
  })
})

test('POST /jobs accepts md2wechat theme ids', async () => {
  let enqueued: { jobId: string, input: { markdown: string, theme?: string } } | undefined
  const app = createPublishApp({
    createJobId: () => 'job_125',
    enqueueJob: async (job) => {
      enqueued = job
    },
  })

  const response = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello', theme: 'bytedance' }),
  }))

  assert.equal(response.status, 202)
  assert.deepEqual(enqueued, {
    jobId: 'job_125',
    input: { markdown: '# hello', theme: 'bytedance' },
  })
})

test('POST /jobs returns enqueue failure detail', async () => {
  const app = createPublishApp({
    createJobId: () => 'job_126',
    enqueueJob: async () => {
      throw new Error('EACCES: permission denied, open /data/jobs/job_126.json')
    },
  })

  const response = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello' }),
  }))

  assert.equal(response.status, 502)
  assert.equal(
    await response.text(),
    '{"error":"failed to enqueue job","detail":"EACCES: permission denied, open /data/jobs/job_126.json"}',
  )
})

test('GET /jobs/:id returns the persisted job record', async () => {
  const app = createPublishApp({
    getJob: async () => ({
      jobId: 'job_123',
      input: { markdown: '# hello' },
      status: 'queued',
      steps: [],
      createdAt: '2026-05-15T00:00:00.000Z',
      updatedAt: '2026-05-15T00:00:00.000Z',
    }),
  })

  const response = await app.fetch(new Request('http://localhost/jobs/job_123'))

  assert.equal(response.status, 200)
  assert.match(await response.text(), /"jobId":"job_123"/)
})

test('GET /themes returns supported theme metadata', async () => {
  const app = createPublishApp()
  const response = await app.fetch(new Request('http://localhost/themes'))

  assert.equal(response.status, 200)

  const payload = JSON.parse(await response.text()) as {
    themes: Array<{ id: string, name: string, source: string }>
  }

  assert.ok(payload.themes.some(theme => theme.id === 'default' && theme.source === 'doocs/md'))
  assert.ok(payload.themes.some(theme => theme.id === 'bytedance' && theme.source === 'doocs/md'))
  assert.ok(payload.themes.some(theme => theme.id === 'apple' && theme.source === 'doocs/md'))
  assert.ok(payload.themes.some(theme => theme.id === 'sports' && theme.source === 'doocs/md'))
  assert.ok(payload.themes.some(theme => theme.id === 'chinese' && theme.source === 'doocs/md'))
  assert.ok(payload.themes.some(theme => theme.id === 'markdowncn-orange-heart' && theme.source === 'markdown.com.cn'))
})

test('GET / returns the editor page', async () => {
  const app = createPublishApp()
  const response = await app.fetch(new Request('http://localhost/'))

  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /text\/html/)
  assert.match(await response.text(), /WeChat Publish Editor/)
})

test('POST /preview returns rendered html', async () => {
  const app = createPublishApp()
  const response = await app.fetch(new Request('http://localhost/preview', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello', theme: 'default' }),
  }))

  assert.equal(response.status, 200)
  const payload = JSON.parse(await response.text()) as { html: string }
  assert.match(payload.html, /微信图文预览/)
  assert.match(payload.html, /<h1[^>]*>hello<\/h1>/i)
})

test('startPublishServer serves POST /jobs end to end', {
  skip: !process.env.RUN_PUBLISH_API_SOCKET_TESTS,
}, async (t) => {
  const server = await startPublishServer(
    { host: '127.0.0.1', port: 0 },
    { createJobId: () => 'job_456' },
  )

  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error)
          return
        }
        resolve()
      })
    })
  })

  const address = server.address()
  assert.ok(address && typeof address === 'object')

  const response = await fetch(`http://127.0.0.1:${address.port}/jobs`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ markdown: '# hello' }),
  })

  assert.equal(response.status, 202)
  assert.equal(await response.text(), '{"jobId":"job_456","status":"queued"}')
})
