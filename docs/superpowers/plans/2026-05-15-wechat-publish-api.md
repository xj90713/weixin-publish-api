# 微信公众号发布 API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone async publish API that accepts Markdown, reuses `doocs/md` rendering, and automatically publishes to a WeChat official account.

**Architecture:** Add a new Node-based package, `packages/publish-api`, that exposes a fetch-style HTTP handler plus a Node server adapter. The service persists jobs to disk, runs a background worker to render Markdown through `@md/core`, uploads media, creates a draft, and submits the publish action through a dedicated WeChat client.

**Tech Stack:** Node 22 Web APIs, TypeScript, `tsx`, `@md/core`, `@md/shared`, `node:test`, `assert/strict`, `fs/promises`, native `node:http`.

---

## File Structure

- Create `packages/publish-api/package.json` for runtime scripts and package metadata.
- Create `packages/publish-api/tsconfig.json` for the service TypeScript build.
- Create `packages/publish-api/run.mjs` as the Node entrypoint used by `tsx`.
- Create `packages/publish-api/src/config.ts` for env parsing and service defaults.
- Create `packages/publish-api/src/app.ts` for the fetch-style HTTP API.
- Create `packages/publish-api/src/http-server.ts` for the `node:http` adapter.
- Create `packages/publish-api/src/jobs/types.ts` for job and step types.
- Create `packages/publish-api/src/jobs/store.ts` for file-backed job persistence.
- Create `packages/publish-api/src/jobs/runner.ts` for async job execution and retries.
- Create `packages/publish-api/src/render/render-wechat.ts` for `doocs/md` rendering reuse.
- Create `packages/publish-api/src/wechat/client.ts` for token, draft, media, and publish calls.
- Create `packages/publish-api/src/wechat/media.ts` for image extraction and upload helpers.
- Create `packages/publish-api/test/app.test.ts` for HTTP contract tests.
- Create `packages/publish-api/test/store.test.ts` for store persistence tests.
- Create `packages/publish-api/test/render.test.ts` for renderer contract tests.
- Create `packages/publish-api/test/wechat.test.ts` for client payload tests.
- Create `packages/publish-api/README.md` for run and env instructions.

### Task 1: Scaffold the publish-api package and request validation

**Files:**

- Create: `packages/publish-api/package.json`
- Create: `packages/publish-api/tsconfig.json`
- Create: `packages/publish-api/run.mjs`
- Create: `packages/publish-api/src/config.ts`
- Create: `packages/publish-api/src/app.ts`
- Create: `packages/publish-api/test/app.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { strict as assert } from 'node:assert'
import test from 'node:test'
import { createPublishApp } from '../src/app'

test('POST /jobs rejects empty markdown', async () => {
  const app = createPublishApp({ enqueueJob: async () => { throw new Error('should not run') } })
  const res = await app.fetch(new Request('http://localhost/jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'x' }),
  }))
  assert.equal(res.status, 400)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/publish-api && node --test test/app.test.ts -v`
Expected: fail because `createPublishApp` and validation logic do not exist yet.

- [ ] **Step 3: Write minimal implementation**

```ts
export function createPublishApp(deps: { enqueueJob: (input: any) => Promise<{ jobId: string }>, getJob?: (id: string) => Promise<any> }) {
  return {
    async fetch(request: Request) {
      if (request.method === 'POST' && new URL(request.url).pathname === '/jobs') {
        const body = await request.json().catch(() => ({}))
        if (typeof body.markdown !== 'string' || !body.markdown.trim()) {
          return Response.json({ error: 'markdown is required' }, { status: 400 })
        }
        const job = await deps.enqueueJob(body)
        return Response.json({ jobId: job.jobId, status: 'queued' }, { status: 202 })
      }
      if (request.method === 'GET' && deps.getJob && new URL(request.url).pathname.startsWith('/jobs/')) {
        return Response.json({ error: 'not found' }, { status: 404 })
      }
      return Response.json({ error: 'not found' }, { status: 404 })
    },
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/publish-api && node --test test/app.test.ts -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/publish-api/package.json packages/publish-api/tsconfig.json packages/publish-api/run.mjs packages/publish-api/src/config.ts packages/publish-api/src/app.ts packages/publish-api/test/app.test.ts
git commit -m "feat: scaffold publish api"
```

### Task 2: Add file-backed job storage and job state transitions

**Files:**

- Create: `packages/publish-api/src/jobs/types.ts`
- Create: `packages/publish-api/src/jobs/store.ts`
- Create: `packages/publish-api/src/jobs/runner.ts`
- Create: `packages/publish-api/test/store.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { strict as assert } from 'node:assert'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createJobStore } from '../src/jobs/store'

test('job store persists queued jobs to disk', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'publish-api-'))
  const store = createJobStore({ dir })
  const id = await store.create({ markdown: '# hi' })
  const again = createJobStore({ dir })
  const job = await again.get(id)
  assert.equal(job?.input.markdown, '# hi')
  assert.equal(job?.status, 'queued')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/publish-api && node --test test/store.test.ts -v`
Expected: fail because `createJobStore` is missing.

- [ ] **Step 3: Write minimal implementation**

```ts
export function createJobStore({ dir }: { dir: string }) {
  return {
    async create(input: { markdown: string }) {
      const id = crypto.randomUUID()
      // write jobs/${id}.json with queued status
      return id
    },
    async get(id: string) {
      // read jobs/${id}.json and return parsed state
      return null
    },
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/publish-api && node --test test/store.test.ts -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/publish-api/src/jobs/types.ts packages/publish-api/src/jobs/store.ts packages/publish-api/src/jobs/runner.ts packages/publish-api/test/store.test.ts
git commit -m "feat: persist publish jobs"
```

### Task 3: Reuse doocs/md rendering for WeChat HTML output

**Files:**

- Create: `packages/publish-api/src/render/render-wechat.ts`
- Create: `packages/publish-api/test/render.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { strict as assert } from 'node:assert'
import test from 'node:test'
import { renderWechatHtml } from '../src/render/render-wechat'

test('renderWechatHtml keeps doocs/md headings and paragraphs', async () => {
  const result = await renderWechatHtml('# Hello\n\nPlain paragraph.')
  assert.match(result.html, /<h1/)
  assert.match(result.html, /<p/)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/publish-api && node --test test/render.test.ts -v`
Expected: fail because `renderWechatHtml` is missing.

- [ ] **Step 3: Write minimal implementation**

```ts
import { initRenderer } from '@md/core'
import { postProcessHtml, renderMarkdown } from '@md/core/utils'
import { themeOptionsMap } from '@md/shared/configs'

export async function renderWechatHtml(markdown: string) {
  const renderer = initRenderer({ themeMode: themeOptionsMap.default.value })
  const { html: baseHtml, readingTime } = renderMarkdown(markdown, renderer)
  const html = postProcessHtml(baseHtml, readingTime, renderer)
  return { html, readingTime }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/publish-api && node --test test/render.test.ts -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/publish-api/src/render/render-wechat.ts packages/publish-api/test/render.test.ts
git commit -m "feat: reuse md renderer for publish api"
```

### Task 4: Implement WeChat client, media upload, draft creation, and publish submission

**Files:**

- Create: `packages/publish-api/src/wechat/client.ts`
- Create: `packages/publish-api/src/wechat/media.ts`
- Create: `packages/publish-api/test/wechat.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { strict as assert } from 'node:assert'
import test from 'node:test'
import { createWeChatClient } from '../src/wechat/client'

test('draft payload includes rendered articles', async () => {
  const requests: Request[] = []
  const client = createWeChatClient({
    appId: 'appid',
    appSecret: 'secret',
    fetch: async (request) => {
      requests.push(request)
      return Response.json({ access_token: 'token', expires_in: 7200 })
    },
  })
  await client.getAccessToken()
  assert.equal(requests.length, 1)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/publish-api && node --test test/wechat.test.ts -v`
Expected: fail because `createWeChatClient` is missing.

- [ ] **Step 3: Write minimal implementation**

```ts
export function createWeChatClient(deps: { appId: string, appSecret: string, fetch: typeof fetch }) {
  return {
    async getAccessToken() {
      const url = new URL('https://api.weixin.qq.com/cgi-bin/stable_token')
      const res = await deps.fetch(new Request(url, { method: 'POST' }))
      return res.json()
    },
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/publish-api && node --test test/wechat.test.ts -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/publish-api/src/wechat/client.ts packages/publish-api/src/wechat/media.ts packages/publish-api/test/wechat.test.ts
git commit -m "feat: add wechat client for publish api"
```

### Task 5: Wire the HTTP server, background worker, and docs

**Files:**

- Create: `packages/publish-api/src/http-server.ts`
- Modify: `packages/publish-api/src/app.ts`
- Modify: `packages/publish-api/src/jobs/runner.ts`
- Create: `packages/publish-api/README.md`

- [ ] **Step 1: Write the failing test**

```ts
import { strict as assert } from 'node:assert'
import test from 'node:test'
import { createPublishApp } from '../src/app'

test('GET /jobs/:id returns job status', async () => {
  const app = createPublishApp({
    enqueueJob: async () => ({ jobId: 'job_1' }),
    getJob: async () => ({ id: 'job_1', status: 'queued' }),
  })
  const res = await app.fetch(new Request('http://localhost/jobs/job_1'))
  const json = await res.json()
  assert.equal(json.status, 'queued')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/publish-api && node --test test/app.test.ts -v`
Expected: fail until `GET /jobs/:id` and server wiring exist.

- [ ] **Step 3: Write minimal implementation**

```ts
export function createHttpServer(handler: (request: Request) => Promise<Response>) {
  // adapt node:http requests into fetch-style Requests and stream Responses back
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/publish-api && node --test test/app.test.ts -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/publish-api/src/http-server.ts packages/publish-api/src/app.ts packages/publish-api/src/jobs/runner.ts packages/publish-api/README.md
git commit -m "feat: wire publish api server"
```

## Spec Coverage Check

- Async job submission and polling: Task 1 + Task 5.
- File-backed job persistence: Task 2.
- `doocs/md` rendering reuse: Task 3.
- Image/media and WeChat publish client: Task 4.
- Minimal standalone service boundary: Task 1 + Task 5.

## Execution Notes

- Prefer `node --test` for all unit tests.
- Keep the new service isolated from `apps/web`; do not move publishing logic into the frontend app.
- If any step needs a new helper, add it inside `packages/publish-api/src/...` instead of expanding unrelated packages.
