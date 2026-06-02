import type { WechatClient } from '../wechat/client.ts'
import type { JobStore } from './store.ts'

import type { JobRecord, JobStatus, JobStep } from './types.ts'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { renderWechatHtml } from '../render/render-wechat.ts'
import { extractImageSources, replaceImageSources } from '../wechat/media.ts'

export interface JobRunner {
  transition: (job: JobRecord, status: JobStatus) => JobRecord
  run: (jobId: string) => Promise<JobRecord>
}

export interface JobRunnerOptions {
  store: JobStore
  client: WechatClient
  fetchImpl?: typeof fetch
}

const STEP_NAMES = [
  'render',
  'upload-inline-images',
  'upload-cover-image',
  'create-draft',
  'submit-publish',
] as const

export function createJobRunner(options?: JobRunnerOptions): JobRunner {
  const fetchImpl = options?.fetchImpl ?? fetch

  return {
    transition(job: JobRecord, status: JobStatus): JobRecord {
      if (job.status === 'succeeded' || job.status === 'failed') {
        throw new Error(`Job is already finished: ${job.jobId}`)
      }

      return {
        ...job,
        status,
      }
    },
    async run(jobId: string): Promise<JobRecord> {
      if (!options) {
        throw new Error('Job runner is not configured for execution')
      }

      const job = await options.store.get(jobId)
      if (!job) {
        throw new Error(`Job not found: ${jobId}`)
      }

      try {
        await options.store.update(jobId, {
          status: 'running',
          steps: buildSteps('render'),
        })

        const rendered = await renderWechatHtml(job.input.markdown, {
          theme: job.input.theme,
        })

        await options.store.update(jobId, {
          steps: buildSteps('upload-inline-images'),
        })
        const articleContent = await replaceImageSources(rendered.html, async (source) => {
          const asset = await loadImageSource(fetchImpl, source)
          return await options.client.uploadImage(asset.file, asset.filename)
        })

        await options.store.update(jobId, {
          steps: buildSteps('upload-cover-image'),
        })
        const coverSource = job.input.coverUrl ?? extractImageSources(articleContent)[0]
        if (!coverSource) {
          throw new Error(`No cover image available for job ${jobId}`)
        }
        const coverAsset = await loadImageSource(fetchImpl, coverSource)
        const thumbMediaId = await options.client.uploadMaterialImage(coverAsset.file, coverAsset.filename)

        await options.store.update(jobId, {
          steps: buildSteps('create-draft'),
        })
        const draftMediaId = await options.client.createDraft({
          title: job.input.title ?? extractTitle(job.input.markdown),
          author: job.input.author,
          content: articleContent,
          contentSourceUrl: job.input.contentSourceUrl,
          thumbMediaId,
        })

        await options.store.update(jobId, {
          steps: buildSteps('submit-publish'),
        })
        const publishResult = await options.client.submitPublish(draftMediaId)

        return await options.store.update(jobId, {
          status: 'succeeded',
          steps: buildSteps('submit-publish', 'succeeded'),
          result: {
            draftMediaId,
            publishId: publishResult.publish_id,
            articleUrl: publishResult.article_url,
          },
        })
      }
      catch (error) {
        return await options.store.update(jobId, {
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },
  }
}

function buildSteps(active: typeof STEP_NAMES[number], terminalStatus: 'succeeded' | 'running' = 'running'): JobStep[] {
  let seenActive = false
  return STEP_NAMES.map((name) => {
    if (name === active) {
      seenActive = true
      return { name, status: terminalStatus }
    }

    if (!seenActive) {
      return { name, status: 'succeeded' }
    }

    return { name, status: 'pending' }
  })
}

async function fetchRemoteFile(fetchImpl: typeof fetch, source: string): Promise<Blob> {
  const response = await fetchImpl(source)
  if (!response.ok) {
    throw new Error(`Failed to fetch remote file: ${source}`)
  }
  return await response.blob()
}

async function loadImageSource(fetchImpl: typeof fetch, source: string): Promise<{ file: Blob, filename: string }> {
  if (isHttpUrl(source)) {
    return {
      file: await fetchRemoteFile(fetchImpl, source),
      filename: guessFilename(source),
    }
  }

  if (path.isAbsolute(source)) {
    return await readLocalFile(source)
  }

  throw new Error(`Unsupported image source: ${source}. Only http(s) URLs and absolute local paths are supported.`)
}

async function readLocalFile(source: string): Promise<{ file: Blob, filename: string }> {
  const buffer = await readFile(source)
  const filename = guessFilename(source)
  return {
    file: new Blob([buffer], { type: guessMimeType(filename) }),
    filename,
  }
}

function guessFilename(source: string): string {
  if (path.isAbsolute(source)) {
    return path.basename(source) || 'image.png'
  }

  try {
    const url = new URL(source)
    const filename = path.basename(url.pathname)
    return filename || 'image.png'
  }
  catch {
    return 'image.png'
  }
}

function isHttpUrl(source: string): boolean {
  try {
    const url = new URL(source)
    return url.protocol === 'http:' || url.protocol === 'https:'
  }
  catch {
    return false
  }
}

function guessMimeType(filename: string): string {
  const extension = path.extname(filename).toLowerCase()
  switch (extension) {
    case '.png':
      return 'image/png'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.gif':
      return 'image/gif'
    case '.webp':
      return 'image/webp'
    default:
      return 'application/octet-stream'
  }
}

function extractTitle(markdown: string): string {
  for (const line of markdown.split('\n')) {
    if (line.startsWith('# ')) {
      return line.slice(2).trim()
    }
  }
  return 'Untitled'
}
