export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed'

export type JobStepStatus = 'pending' | 'running' | 'succeeded' | 'failed'

export interface PublishJobInput {
  markdown: string
  title?: string
  digest?: string
  coverUrl?: string
  author?: string
  contentSourceUrl?: string
  theme?: string
}

export interface JobStep {
  name: string
  status: JobStepStatus
}

export interface PublishJobResult {
  draftMediaId?: string
  publishId?: string
  articleUrl?: string
}

export interface JobRecord {
  jobId: string
  input: PublishJobInput
  status: JobStatus
  steps: JobStep[]
  result?: PublishJobResult
  error?: string
  createdAt: string
  updatedAt: string
}

export interface CreateJobInput {
  jobId: string
  input: PublishJobInput
}

export interface UpdateJobInput {
  status?: JobStatus
  steps?: JobStep[]
  result?: PublishJobResult
  error?: string
}
