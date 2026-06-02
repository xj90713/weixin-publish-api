# WeChat Publish API

`weixin-publish-api` is a single-package TypeScript service for publishing Markdown content to
WeChat Official Accounts through a standalone HTTP API.

## What remains

- `src/`: application source code
- `src/core/`: Markdown rendering pipeline reused by the API
- `src/shared/`: shared configs, types, and utilities used by the renderer
- `test/`: API and rendering tests

Removed from this repo during API-only cleanup:

- web frontend
- MCP server
- CLI packaging
- VS Code extension
- uTools plugin
- example worker package

## Requirements

- Node.js `>= 22.19.0`
- pnpm `>= 10`

## Install

```bash
pnpm install
```

## Run the API

```bash
export WECHAT_APP_ID=your-app-id
export WECHAT_APP_SECRET=your-app-secret
pnpm start
```

The default listen address is `0.0.0.0:8787`.

## Web editor

After the service starts, open:

```text
http://127.0.0.1:8787/
```

The built-in page provides:

- left-side Markdown editing
- right-side WeChat preview rendered by the backend
- theme switching in the top-right toolbar
- submit-to-WeChat and job-status query buttons

## API endpoints

- `POST /jobs`: submit a Markdown publish job
- `GET /jobs/:id`: query job status
- `GET /themes`: list supported themes
- `POST /preview`: render Markdown to the WeChat preview HTML

## Supported themes

- `default`
- `bytedance`
- `apple`
- `sports`
- `chinese`
- `grace`
- `simple`
- `markdowncn-orange-heart`
- `markdowncn-ink-black`
- `markdowncn-purple-bloom`

## Image sources

- Inline Markdown images and `coverUrl` accept `http://` and `https://` URLs
- Inline Markdown images and `coverUrl` also accept absolute local file paths
- Relative paths such as `./cover.png` are not supported

## Docker

```bash
docker build -t wechat-publish-api:latest .
docker run --rm -p 8787:8787 \
  -e WECHAT_APP_ID=your-app-id \
  -e WECHAT_APP_SECRET=your-app-secret \
  -v "$(pwd)/.publish-api:/data" \
  wechat-publish-api:latest
```

## Kubernetes

Example manifests live in [deploy/k8s/publish-api](deploy/k8s/publish-api).
Apply them after replacing the image and credentials in the sample Secret.

## Development

```bash
pnpm dev
pnpm test
pnpm run type-check
```
