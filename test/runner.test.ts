import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'vitest'

import { createJobRunner } from '../src/jobs/runner.ts'
import { createJobStore } from '../src/jobs/store.ts'

test('job runner renders, drafts, and publishes a queued job', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'publish-api-runner-'))
  const store = createJobStore({ dir })
  await store.create({
    jobId: 'job_123',
    input: {
      markdown: '# Hello\n\n![Cover](https://assets.test/cover.png)\n\nBody copy.',
      coverUrl: 'https://assets.test/cover.png',
    },
  })

  const runner = createJobRunner({
    store,
    client: {
      getAccessToken: async () => 'token_123',
      uploadImage: async (_file, filename) => `https://cdn.test/${filename}`,
      uploadMaterialImage: async () => 'thumb_001',
      createDraft: async (article) => {
        assert.match(article.content, /https:\/\/cdn\.test\/cover\.png/)
        return 'draft_001'
      },
      submitPublish: async () => ({ publish_id: 'publish_001', article_url: 'https://mp.weixin.qq.com/s/demo' }),
    },
    fetchImpl: async () => new Response(new Blob(['png'], { type: 'image/png' }), { status: 200 }),
  })

  const result = await runner.run('job_123')

  assert.equal(result.status, 'succeeded')
  assert.equal(result.result?.draftMediaId, 'draft_001')
  assert.equal(result.result?.publishId, 'publish_001')
  assert.equal(result.result?.articleUrl, 'https://mp.weixin.qq.com/s/demo')
})

test('job runner uploads images from absolute local paths', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'publish-api-runner-'))
  const imagePath = path.join(dir, 'cover.png')
  await writeFile(imagePath, 'png')

  const store = createJobStore({ dir })
  await store.create({
    jobId: 'job_local_123',
    input: {
      markdown: `# Hello\n\n![Cover](${imagePath})\n\nBody copy.`,
      coverUrl: imagePath,
    },
  })

  const uploadedFilenames: string[] = []
  const runner = createJobRunner({
    store,
    client: {
      getAccessToken: async () => 'token_123',
      uploadImage: async (_file, filename) => {
        uploadedFilenames.push(String(filename))
        return `https://cdn.test/${filename}`
      },
      uploadMaterialImage: async (_file, filename) => {
        uploadedFilenames.push(String(filename))
        return 'thumb_001'
      },
      createDraft: async (article) => {
        assert.match(article.content, /https:\/\/cdn\.test\/cover\.png/)
        return 'draft_001'
      },
      submitPublish: async () => ({ publish_id: 'publish_001', article_url: 'https://mp.weixin.qq.com/s/demo' }),
    },
  })

  const result = await runner.run('job_local_123')

  assert.equal(result.status, 'succeeded')
  assert.deepEqual(uploadedFilenames, ['cover.png', 'cover.png'])
})

test('job runner rejects relative local image paths', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'publish-api-runner-'))
  const store = createJobStore({ dir })
  await store.create({
    jobId: 'job_relative_123',
    input: {
      markdown: '# Hello\n\n![Cover](./cover.png)\n\nBody copy.',
      coverUrl: './cover.png',
    },
  })

  const runner = createJobRunner({
    store,
    client: {
      getAccessToken: async () => 'token_123',
      uploadImage: async () => 'https://cdn.test/cover.png',
      uploadMaterialImage: async () => 'thumb_001',
      createDraft: async () => 'draft_001',
      submitPublish: async () => ({ publish_id: 'publish_001' }),
    },
  })

  const result = await runner.run('job_relative_123')

  assert.equal(result.status, 'failed')
  assert.match(result.error ?? '', /Unsupported image source/)
})
