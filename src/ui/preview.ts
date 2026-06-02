import { renderWechatHtml } from '../render/render-wechat.ts'

export interface PreviewPayload {
  markdown: string
  theme?: string
}

export async function buildPreviewHtml(payload: PreviewPayload): Promise<{ html: string }> {
  const rendered = await renderWechatHtml(payload.markdown, {
    theme: payload.theme,
  })

  return {
    html: `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body {
      margin: 0;
      background: #f5f7fb;
      padding: 24px 18px 40px;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif;
    }

    .wechat-shell {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px;
      box-shadow: 0 20px 48px rgba(15, 23, 42, 0.08);
      overflow: hidden;
    }

    .wechat-head {
      padding: 14px 18px;
      border-bottom: 1px solid #edf2f7;
      font-size: 13px;
      color: #6b7280;
      letter-spacing: 0.03em;
    }

    .wechat-body {
      padding: 22px 22px 30px;
    }
  </style>
</head>
<body>
  <div class="wechat-shell">
    <div class="wechat-head">微信图文预览</div>
    <div class="wechat-body">${rendered.html}</div>
  </div>
</body>
</html>`,
  }
}
