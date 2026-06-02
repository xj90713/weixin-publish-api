const DEFAULT_DEBOUNCE_MS = 700
const POLL_INTERVAL_MS = 2500

const themeSelect = document.querySelector('#themeSelect')
const titleInput = document.querySelector('#titleInput')
const authorInput = document.querySelector('#authorInput')
const coverInput = document.querySelector('#coverInput')
const markdownInput = document.querySelector('#markdownInput')
const previewButton = document.querySelector('#previewButton')
const submitButton = document.querySelector('#submitButton')
const statusButton = document.querySelector('#statusButton')
const previewFrame = document.querySelector('#previewFrame')
const editorMeta = document.querySelector('#editorMeta')
const previewMeta = document.querySelector('#previewMeta')
const jobIdValue = document.querySelector('#jobIdValue')
const jobStatusValue = document.querySelector('#jobStatusValue')
const messageValue = document.querySelector('#messageValue')
const articleLink = document.querySelector('#articleLink')
const toast = document.querySelector('#toast')

let debounceTimer = null
let lastJobId = ''
let pollTimer = null
let toastTimer = null

function setMessage(message, tone = 'info') {
  messageValue.textContent = message
  showToast(message, tone)
}

function setJobStatus(status) {
  jobStatusValue.textContent = status
}

function showToast(message, tone = 'info') {
  toast.textContent = message
  toast.classList.remove('hidden', 'success', 'error', 'info')
  toast.classList.add(tone)

  if (toastTimer) {
    clearTimeout(toastTimer)
  }

  toastTimer = setTimeout(() => {
    toast.classList.add('hidden')
  }, 3200)
}

function setBusy(button, isBusy, label) {
  button.disabled = isBusy
  button.dataset.label = button.dataset.label || button.textContent
  button.textContent = isBusy ? label : button.dataset.label
  button.classList.toggle('is-busy', isBusy)
}

function updateEditorMeta() {
  editorMeta.textContent = `${markdownInput.value.length} chars`
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function setArticleLink(url) {
  if (!url) {
    articleLink.classList.add('hidden')
    articleLink.removeAttribute('href')
    return
  }

  articleLink.href = url
  articleLink.textContent = '打开文章'
  articleLink.classList.remove('hidden')
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options)
  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) {
    throw new Error(data.error || `Request failed: ${response.status}`)
  }
  return data
}

function currentPayload() {
  return {
    markdown: markdownInput.value,
    theme: themeSelect.value || 'default',
    title: titleInput.value.trim() || undefined,
    author: authorInput.value.trim() || undefined,
    coverUrl: coverInput.value.trim() || undefined,
  }
}

async function refreshPreview() {
  updateEditorMeta()
  previewMeta.textContent = '渲染中...'
  setBusy(previewButton, true, '预览中...')

  try {
    const payload = currentPayload()
    const result = await fetchJson('/preview', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    previewFrame.srcdoc = result.html
    previewMeta.textContent = `主题：${payload.theme}`
    setMessage('预览已刷新', 'success')
  }
  catch (error) {
    previewMeta.textContent = '渲染失败'
    setMessage(error instanceof Error ? error.message : String(error), 'error')
  }
  finally {
    setBusy(previewButton, false, '预览中...')
  }
}

function schedulePreview() {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  debounceTimer = setTimeout(() => {
    refreshPreview()
  }, DEFAULT_DEBOUNCE_MS)
}

async function loadThemes() {
  const result = await fetchJson('/themes')

  themeSelect.innerHTML = ''
  for (const theme of result.themes) {
    const option = document.createElement('option')
    option.value = theme.id
    option.textContent = `${theme.name} (${theme.id})`
    themeSelect.append(option)
  }

  themeSelect.value = 'default'
}

async function submitJob() {
  setBusy(submitButton, true, '提交中...')
  setMessage('提交中...', 'info')
  setArticleLink('')

  try {
    const result = await fetchJson('/jobs', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(currentPayload()),
    })

    lastJobId = result.jobId
    jobIdValue.textContent = lastJobId
    setJobStatus(result.status)
    setMessage(`已提交任务 ${lastJobId}`, 'success')

    stopPolling()
    pollTimer = setInterval(() => {
      void loadJobStatus()
    }, POLL_INTERVAL_MS)
    await loadJobStatus()
  }
  catch (error) {
    setMessage(error instanceof Error ? error.message : String(error), 'error')
  }
  finally {
    setBusy(submitButton, false, '提交中...')
  }
}

async function loadJobStatus() {
  if (!lastJobId) {
    setMessage('还没有任务，请先提交公众号', 'error')
    return
  }

  try {
    setBusy(statusButton, true, '查询中...')
    const job = await fetchJson(`/jobs/${lastJobId}`)
    setJobStatus(job.status)
    setMessage(job.error || `任务 ${job.status}`, job.status === 'failed' ? 'error' : 'success')
    setArticleLink(job.result?.articleUrl || '')

    if (job.status === 'succeeded' || job.status === 'failed') {
      stopPolling()
    }
  }
  catch (error) {
    stopPolling()
    setMessage(error instanceof Error ? error.message : String(error), 'error')
  }
  finally {
    setBusy(statusButton, false, '查询中...')
  }
}

async function boot() {
  try {
    await loadThemes()
    updateEditorMeta()
    await refreshPreview()
  }
  catch (error) {
    setMessage(error instanceof Error ? error.message : String(error), 'error')
  }
}

markdownInput.addEventListener('input', schedulePreview)
themeSelect.addEventListener('change', () => {
  void refreshPreview()
})
titleInput.addEventListener('input', schedulePreview)
authorInput.addEventListener('input', schedulePreview)
coverInput.addEventListener('input', schedulePreview)
previewButton.addEventListener('click', () => {
  void refreshPreview()
})
submitButton.addEventListener('click', () => {
  void submitJob()
})
statusButton.addEventListener('click', () => {
  void loadJobStatus()
})

void boot()
