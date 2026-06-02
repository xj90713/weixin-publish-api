# <img src="public/mpmd/logo.svg" alt="Weixin Publish API" width="56" /> Weixin Publish API

Standalone Markdown-to-WeChat publishing service for WeChat Official Accounts.

[中文文档](README.zh-CN.md)

`weixin-publish-api` is a TypeScript service that accepts Markdown, renders it into WeChat-compatible HTML, uploads local or remote images when needed, creates a draft, and submits it to the WeChat publishing API.

It also ships with a built-in browser editor at `http://127.0.0.1:8787/` so you can preview themes, submit articles, and query job status without building a separate frontend.

![Editor preview](editor-preview.png)

## Highlights

- Async publish workflow with job status tracking
- WeChat-friendly HTML rendering reused from the existing renderer pipeline
- Built-in web editor and preview page
- Theme switching for both bundled themes and `markdown.com.cn` themes
- Support for `http(s)` images and absolute local file paths
- Docker and Kubernetes deployment examples

## Quick Start

### Requirements

- Node.js `>= 22.19.0`
- pnpm `>= 10`

> [!IMPORTANT]
> Use `pnpm install`. This repository uses `pnpm-lock.yaml` and is intended to be installed with pnpm.

### Install

```bash
pnpm install
```

### Run locally

```bash
export WECHAT_APP_ID=your-app-id
export WECHAT_APP_SECRET=your-app-secret
pnpm start
```

Open:

```text
http://127.0.0.1:8787/
```

## Configuration

| Variable               | Default                                        | Description                        |
| ---------------------- | ---------------------------------------------- | ---------------------------------- |
| `PUBLISH_API_HOST`     | `0.0.0.0`                                      | HTTP listen host                   |
| `PUBLISH_API_PORT`     | `8787`                                         | HTTP listen port                   |
| `PUBLISH_API_DATA_DIR` | `.publish-api` under current working directory | Persistent job data directory      |
| `WECHAT_APP_ID`        | -                                              | WeChat Official Account app id     |
| `WECHAT_APP_SECRET`    | -                                              | WeChat Official Account app secret |
| `WECHAT_API_ORIGIN`    | `https://api.weixin.qq.com`                    | Optional API origin override       |

## API

### `POST /jobs`

Submit a publish job.

```json
{
  "markdown": "# Hello WeChat",
  "title": "Hello WeChat",
  "digest": "Short summary",
  "coverUrl": "https://example.com/cover.png",
  "author": "your-name",
  "contentSourceUrl": "https://example.com/article",
  "theme": "default"
}
```

Response:

```json
{
  "jobId": "job_123",
  "status": "queued"
}
```

### `GET /jobs/:id`

Query job status and publish result.

### `POST /preview`

Render Markdown into WeChat-compatible preview HTML without publishing.

### `GET /themes`

List supported theme metadata.

## Themes

Bundled themes include:

- `default`
- `bytedance`
- `apple`
- `sports`
- `chinese`
- `grace`
- `simple`

Additional themes are loaded from `markdown.com.cn`, such as:

- `markdowncn-orange-heart`
- `markdowncn-ink-black`
- `markdowncn-purple-bloom`

## Images

- Remote `http://` and `https://` image URLs are supported
- Absolute local file paths are supported for inline images and `coverUrl`
- Relative paths such as `./cover.png` are not supported

## Development

```bash
pnpm dev
pnpm test
pnpm run type-check
```

## Deployment

### Docker

```bash
docker build -t wechat-publish-api:latest .
docker run --rm -p 8787:8787 \
  -e WECHAT_APP_ID=your-app-id \
  -e WECHAT_APP_SECRET=your-app-secret \
  -v "$(pwd)/.publish-api:/data" \
  wechat-publish-api:latest
```

### Kubernetes

Sample manifests are available in [`deploy/k8s/publish-api`](deploy/k8s/publish-api).
