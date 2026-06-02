import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { PublishConfig } from './config.ts'
import type { JobRecord, PublishJobInput } from './jobs/types.ts'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'

import { createServer } from 'node:http'
import path from 'node:path'
import { publishConfig } from './config.ts'
import { createJobRunner } from './jobs/runner.ts'
import { createJobStore } from './jobs/store.ts'
import { isSupportedTheme, listSupportedThemes } from './render/render-wechat.ts'
import { renderEditorPage } from './ui/page.ts'
import { buildPreviewHtml } from './ui/preview.ts'
import { createWeChatClient } from './wechat/client.ts'

export interface PublishJobDeps {
  createJobId?: () => string
  enqueueJob?: (job: { jobId: string, input: PublishJobInput }) => void | Promise<void>
  getJob?: (jobId: string) => Promise<JobRecord | undefined>
}

export interface PublishApp {
  fetch: (request: Request) => Promise<Response>
}

function formatErrorDetail(error: unknown): string {
  if (error instanceof Error && typeof error.message === 'string' && error.message.trim()) {
    return abbreviateSingleLine(error.message, 300)
  }
  return 'unknown enqueue failure'
}

function abbreviateSingleLine(value: string, maxLength: number): string {
  const normalized = value.replace(/[\r\n\t]+/g, ' ').trim()
  if (normalized.length <= maxLength) {
    return normalized
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 3))}...`
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  })
}

function htmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
    },
  })
}

function textResponse(body: string, contentType: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': contentType,
    },
  })
}

async function readRequestBody(request: Request): Promise<string> {
  return await request.text()
}

function parsePublishInput(payload: unknown): PublishJobInput | null {
  if (!payload || typeof payload !== 'object') {
    return null
  }

  const input = payload as Record<string, unknown>
  if (typeof input.markdown !== 'string' || !input.markdown.trim()) {
    return null
  }

  const parsed: PublishJobInput = {
    markdown: input.markdown.trim(),
  }

  if (typeof input.title === 'string')
    parsed.title = input.title
  if (typeof input.digest === 'string')
    parsed.digest = input.digest
  if (typeof input.coverUrl === 'string')
    parsed.coverUrl = input.coverUrl
  if (typeof input.author === 'string')
    parsed.author = input.author
  if (typeof input.contentSourceUrl === 'string')
    parsed.contentSourceUrl = input.contentSourceUrl
  if (typeof input.theme === 'string' && isSupportedTheme(input.theme))
    parsed.theme = input.theme

  return parsed
}

export function createPublishApp(deps: PublishJobDeps = {}): PublishApp {
  return {
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url)

      if (request.method === 'GET' && url.pathname === '/') {
        return htmlResponse(renderEditorPage())
      }

      if (request.method === 'GET' && url.pathname === '/ui/app.js') {
        return textResponse(getUiAsset('app.js'), 'text/javascript; charset=utf-8')
      }

      if (request.method === 'GET' && url.pathname === '/ui/app.css') {
        return textResponse(getUiAsset('app.css'), 'text/css; charset=utf-8')
      }

      if (request.method === 'GET' && url.pathname === '/public/mpmd/icon-256.png') {
        return new Response(readFileSync(new URL('../public/mpmd/icon-256.png', import.meta.url)), {
          status: 200,
          headers: {
            'content-type': 'image/png',
          },
        })
      }

      if (request.method === 'POST' && url.pathname === '/jobs') {
        let payload: unknown

        try {
          const body = await readRequestBody(request)
          payload = body.length > 0 ? JSON.parse(body) : {}
        }
        catch {
          return jsonResponse({ error: 'invalid json' }, 400)
        }

        const input = parsePublishInput(payload)
        if (!input) {
          return jsonResponse({ error: 'markdown is required' }, 400)
        }

        const jobId = deps.createJobId?.() ?? crypto.randomUUID()
        try {
          await deps.enqueueJob?.({ jobId, input })
        }
        catch (error) {
          const detail = formatErrorDetail(error)
          console.error('Failed to enqueue publish job', {
            jobId,
            title: input.title,
            coverUrl: input.coverUrl,
            detail,
          })
          return jsonResponse({ error: 'failed to enqueue job', detail }, 502)
        }

        return jsonResponse({ jobId, status: 'queued' }, 202)
      }

      if (request.method === 'POST' && url.pathname === '/preview') {
        let payload: unknown

        try {
          const body = await readRequestBody(request)
          payload = body.length > 0 ? JSON.parse(body) : {}
        }
        catch {
          return jsonResponse({ error: 'invalid json' }, 400)
        }

        const input = parsePublishInput(payload)
        if (!input) {
          return jsonResponse({ error: 'markdown is required' }, 400)
        }

        const preview = await buildPreviewHtml({
          markdown: input.markdown,
          theme: input.theme,
        })

        return jsonResponse(preview, 200)
      }

      if (request.method === 'GET' && url.pathname === '/themes') {
        return jsonResponse({ themes: listSupportedThemes() }, 200)
      }

      if (request.method === 'GET' && deps.getJob && url.pathname.startsWith('/jobs/')) {
        const jobId = url.pathname.slice('/jobs/'.length)
        const job = await deps.getJob(jobId)
        if (!job) {
          return jsonResponse({ error: 'not found' }, 404)
        }
        return jsonResponse(job, 200)
      }

      return jsonResponse({ error: 'not found' }, 404)
    },
  }
}

const UI_APP_JS = String.raw`
${readFileSync(new URL('./ui/app.js', import.meta.url), 'utf-8')}
`

const UI_APP_CSS = String.raw`
${readFileSync(new URL('./ui/app.css', import.meta.url), 'utf-8')}
`

function getUiAsset(name: 'app.js' | 'app.css'): string {
  if (name === 'app.js') {
    return UI_APP_JS
  }

  return UI_APP_CSS
}

async function readIncomingBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []

  for await (const chunk of request)
    chunks.push(Buffer.from(chunk))

  return Buffer.concat(chunks)
}

async function writeResponse(response: Response, outgoing: ServerResponse): Promise<void> {
  const headers = Object.fromEntries(response.headers.entries())
  outgoing.writeHead(response.status, headers)

  const body = await response.arrayBuffer()
  outgoing.end(Buffer.from(body))
}

export function createDefaultPublishDeps(config: PublishConfig = publishConfig): PublishJobDeps {
  const store = createJobStore({ dir: path.join(config.dataDir, 'jobs') })
  const client = createWeChatClient({
    appId: config.wechatAppId,
    appSecret: config.wechatAppSecret,
    apiOrigin: config.wechatApiOrigin,
  })
  const runner = createJobRunner({ store, client })

  return {
    async enqueueJob(job) {
      await store.create(job)
      void queueMicrotask(async () => {
        await runner.run(job.jobId)
      })
    },
    async getJob(jobId) {
      return await store.get(jobId)
    },
  }
}

export async function startPublishServer(config: PublishConfig = publishConfig, deps: PublishJobDeps = createDefaultPublishDeps(config)): Promise<Server> {
  const app = createPublishApp(deps)

  const server = createServer(async (incoming, outgoing) => {
    const url = new URL(incoming.url ?? '/', `http://${incoming.headers.host ?? `${config.host}:${config.port}`}`)
    const body = await readIncomingBody(incoming)
    const request = new Request(url, {
      method: incoming.method,
      headers: incoming.headers as HeadersInit,
      body: body.length > 0 ? body : undefined,
    })

    const response = await app.fetch(request)
    await writeResponse(response, outgoing)
  })

  await new Promise<void>((resolve) => {
    server.listen(config.port, config.host, resolve)
  })

  return server
}
