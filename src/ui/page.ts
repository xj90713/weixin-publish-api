export function renderEditorPage(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WeChat Publish API Editor</title>
  <link rel="stylesheet" href="/ui/app.css">
</head>
<body>
  <div class="app-shell">
    <div id="toast" class="toast hidden" role="status" aria-live="polite"></div>

    <header class="topbar">
      <div class="brand">
        <img src="/public/mpmd/icon-256.png" alt="logo" class="brand-logo">
        <div>
          <div class="brand-title">WeChat Publish Editor</div>
          <div class="brand-subtitle">左侧 Markdown，右侧微信预览</div>
        </div>
      </div>
      <div class="toolbar">
        <label class="field">
          <span>主题</span>
          <select id="themeSelect"></select>
        </label>
        <label class="field compact">
          <span>标题</span>
          <input id="titleInput" type="text" placeholder="可选，不填则从 Markdown 标题提取">
        </label>
        <label class="field compact">
          <span>作者</span>
          <input id="authorInput" type="text" placeholder="可选">
        </label>
        <label class="field wide">
          <span>封面图</span>
          <input id="coverInput" type="text" placeholder="支持 https://... 或绝对本地路径 /data/images/cover.png">
        </label>
        <button id="previewButton" class="btn secondary" type="button">刷新预览</button>
        <button id="submitButton" class="btn primary" type="button">提交公众号</button>
        <button id="statusButton" class="btn ghost" type="button">查询状态</button>
      </div>
    </header>

    <main class="workspace">
      <section class="pane editor-pane">
        <div class="pane-header">
          <span>Markdown</span>
          <span class="muted" id="editorMeta">准备中</span>
        </div>
        <textarea id="markdownInput" spellcheck="false"># AI 日报

## 今日要点

- 在这里粘贴你的 Markdown 内容。
- 右侧会展示走服务端渲染后的微信效果。
- 切换主题会立即刷新预览。
</textarea>
      </section>

      <section class="pane preview-pane">
        <div class="pane-header">
          <span>微信预览</span>
          <span class="muted" id="previewMeta">未渲染</span>
        </div>
        <iframe id="previewFrame" title="wechat-preview"></iframe>
      </section>
    </main>

    <footer class="statusbar">
      <div class="status-item"><span class="label">任务</span><span id="jobIdValue">-</span></div>
      <div class="status-item"><span class="label">状态</span><span id="jobStatusValue">idle</span></div>
      <div class="status-item stretch"><span class="label">消息</span><span id="messageValue">等待操作</span></div>
      <a id="articleLink" class="status-link hidden" target="_blank" rel="noreferrer">打开文章</a>
    </footer>
  </div>

  <script type="module" src="/ui/app.js"></script>
</body>
</html>`
}
