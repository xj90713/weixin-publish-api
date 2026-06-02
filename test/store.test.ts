import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'vitest'

import { createJobStore } from '../src/jobs/store.ts'

test('job status survives a fresh store instance', async () => {
  const dir = await fsMkdtemp()

  const firstStore = createJobStore({ dir })
  const created = await firstStore.create({
    jobId: 'job_123',
    input: {
      markdown: '# hello',
      title: 'Hello',
    },
  })

  assert.equal(created.status, 'queued')

  const updated = await firstStore.update('job_123', {
    status: 'running',
  })

  assert.equal(updated.status, 'running')

  const secondStore = createJobStore({ dir })
  const loaded = await secondStore.get('job_123')

  assert.ok(loaded)
  assert.equal(loaded?.status, 'running')
  assert.equal(loaded?.input.markdown, '# hello')
  assert.equal(loaded?.input.title, 'Hello')
  assert.equal(loaded?.jobId, 'job_123')
  assert.equal(loaded?.createdAt, created.createdAt)
})

test('update rejects missing jobs', async () => {
  const dir = await fsMkdtemp()
  const store = createJobStore({ dir })

  await assert.rejects(
    async () => await store.update('missing', { status: 'running' }),
    /Job not found: missing/,
  )
})

test('get rejects invalid job records', async () => {
  const dir = await fsMkdtemp()
  await mkdir(dir, { recursive: true })
  await writeFile(
    path.join(dir, 'job_bad.json'),
    JSON.stringify({ jobId: 'job_bad', input: { markdown: '# hello' } }),
    'utf8',
  )

  const store = createJobStore({ dir })

  await assert.rejects(
    async () => await store.get('job_bad'),
    /Invalid job record: job_bad/,
  )
})

async function fsMkdtemp(): Promise<string> {
  const prefix = path.join(os.tmpdir(), 'publish-api-jobs-')
  return await import('node:fs/promises').then(async fs => await fs.mkdtemp(prefix))
}
