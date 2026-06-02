import type { CreateJobInput, JobRecord, JobStatus, UpdateJobInput } from './types.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

import path from 'node:path'
import process from 'node:process'
import { createJobRunner } from './runner.ts'

export interface JobStore {
  create: (input: CreateJobInput) => Promise<JobRecord>
  get: (jobId: string) => Promise<JobRecord | undefined>
  update: (jobId: string, input: UpdateJobInput) => Promise<JobRecord>
}

export interface JobStoreOptions {
  dir?: string
}

export function createJobStore(options: JobStoreOptions = {}): JobStore {
  const dir = options.dir ?? path.join(process.cwd(), 'jobs')
  const runner = createJobRunner()

  return {
    async create(input: CreateJobInput): Promise<JobRecord> {
      const now = new Date().toISOString()
      const job: JobRecord = {
        jobId: input.jobId,
        input: input.input,
        status: 'queued',
        steps: [],
        createdAt: now,
        updatedAt: now,
      }

      await persistJob(dir, job)
      return job
    },
    async get(jobId: string): Promise<JobRecord | undefined> {
      return await loadJob(dir, jobId)
    },
    async update(jobId: string, input: UpdateJobInput): Promise<JobRecord> {
      const job = await loadJob(dir, jobId)
      if (!job) {
        throw new Error(`Job not found: ${jobId}`)
      }

      const status = input.status ?? job.status
      const transitioned = status === job.status
        ? job
        : runner.transition(job, status as JobStatus)

      const updated: JobRecord = {
        ...transitioned,
        steps: input.steps ?? job.steps,
        result: input.result ?? job.result,
        error: input.error ?? job.error,
        updatedAt: new Date().toISOString(),
      }

      await persistJob(dir, updated)
      return updated
    },
  }
}

function jobPath(dir: string, jobId: string): string {
  return path.join(dir, `${jobId}.json`)
}

async function persistJob(dir: string, job: JobRecord): Promise<void> {
  await mkdir(dir, { recursive: true })
  await writeFile(jobPath(dir, job.jobId), `${JSON.stringify(job, null, 2)}\n`, 'utf8')
}

async function loadJob(dir: string, jobId: string): Promise<JobRecord | undefined> {
  try {
    const raw = await readFile(jobPath(dir, jobId), 'utf8')
    return parseJobRecord(raw, jobId)
  }
  catch (error) {
    if (isMissingFileError(error)) {
      return undefined
    }
    throw error
  }
}

function parseJobRecord(raw: string, jobId: string): JobRecord {
  const value = JSON.parse(raw) as Partial<JobRecord>

  if (!value
    || value.jobId !== jobId
    || !isPublishJobInput(value.input)
    || !isJobStatus(value.status)
    || !Array.isArray(value.steps)
    || typeof value.createdAt !== 'string'
    || typeof value.updatedAt !== 'string') {
    throw new Error(`Invalid job record: ${jobId}`)
  }

  return {
    jobId: value.jobId,
    input: value.input,
    status: value.status,
    steps: value.steps as JobRecord['steps'],
    result: value.result,
    error: value.error,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function isPublishJobInput(value: unknown): value is JobRecord['input'] {
  return typeof value === 'object'
    && value !== null
    && 'markdown' in value
    && typeof (value as { markdown?: unknown }).markdown === 'string'
}

function isJobStatus(value: unknown): value is JobStatus {
  return value === 'queued'
    || value === 'running'
    || value === 'succeeded'
    || value === 'failed'
}

function isMissingFileError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: string }).code === 'ENOENT'
}
