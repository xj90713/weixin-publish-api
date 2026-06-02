# <img src="public/mpmd/logo.svg" alt="Weixin Publish API" width="56" /> Weixin Publish API

Standalone Markdown-to-WeChat publishing service for WeChat Official Accounts.

[English](#english) | [中文](#中文)

---

## English

`weixin-publish-api` is a TypeScript service that accepts Markdown, renders it into WeChat-compatible HTML, uploads local or remote images when needed, creates a draft, and submits it to the WeChat publishing API.

It also ships with a built-in browser editor at `http://127.0.0.1:8787/` so you can preview themes, submit articles, and query job status without building a separate frontend.

### Highlights

- Async publish workflow with job status tracking
- WeChat-friendly HTML rendering reused from the existing renderer pipeline
- Built-in web editor and preview page
- Theme switching for both bundled themes and `markdown.com.cn` themes
- Support for `http(s)` images and absolute local file paths
- Docker and Kubernetes deployment examples

### Quick Start

#### Requirements

- Node.js `>= 22.19.0`
- pnpm `>= 10`

> [!IMPORTANT]
> Use `pnpm install`. This repository uses `pnpm-lock.yaml` and is intended to be installed with pnpm.

#### Install

```bash
pnpm install
```

#### Run locally

```bash
export WECHAT_APP_ID=your-app-id
export WECHAT_APP_SECRET=your-app-secret
pnpm start
```

Open:

```text
http://127.0.0.1:8787/
```

### Configuration

| Variable               | Default                                        | Description                        |
| ---------------------- | ---------------------------------------------- | ---------------------------------- |
| `PUBLISH_API_HOST`     | `0.0.0.0`                                      | HTTP listen host                   |
| `PUBLISH_API_PORT`     | `8787`                                         | HTTP listen port                   |
| `PUBLISH_API_DATA_DIR` | `.publish-api` under current working directory | Persistent job data directory      |
| `WECHAT_APP_ID`        | -                                              | WeChat Official Account app id     |
| `WECHAT_APP_SECRET`    | -                                              | WeChat Official Account app secret |
| `WECHAT_API_ORIGIN`    | `https://api.weixin.qq.com`                    | Optional API origin override       |

### API

#### `POST /jobs`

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

#### `GET /jobs/:id`

Query job status and publish result.

#### `POST /preview`

Render Markdown into WeChat-compatible preview HTML without publishing.

#### `GET /themes`

List supported theme metadata.

### Themes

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

### Images

- Remote `http://` and `https://` image URLs are supported
- Absolute local file paths are supported for inline images and `coverUrl`
- Relative paths such as `./cover.png` are not supported

### Development

```bash
pnpm dev
pnpm test
pnpm run type-check
```

### Deployment

#### Docker

```bash
docker build -t wechat-publish-api:latest .
docker run --rm -p 8787:8787 \
  -e WECHAT_APP_ID=your-app-id \
  -e WECHAT_APP_SECRET=your-app-secret \
  -v "$(pwd)/.publish-api:/data" \
  wechat-publish-api:latest
```

#### Kubernetes

Sample manifests are available in [`deploy/k8s/publish-api`](deploy/k8s/publish-api).

---

## 中文

`weixin-publish-api` 是一个独立的 TypeScript 服务，用来接收 Markdown、渲染为适配公众号的 HTML、按需处理本地或远程图片、创建草稿，并自动提交到微信公众号发布接口。

服务同时内置了一个浏览器编辑器，启动后访问 `http://127.0.0.1:8787/` 即可直接预览主题、提交文章和查询任务状态，不需要额外再搭前端。

### 功能特性

- 异步发布流程，支持任务状态跟踪
- 复用现有渲染管线，输出适配微信公众号的 HTML
- 内置 Web 编辑器和预览页
- 支持内置主题与 `markdown.com.cn` 主题切换
- 支持远程图片和绝对路径本地图片
- 提供 Docker 与 Kubernetes 部署示例

### 快速开始

#### 环境要求

- Node.js `>= 22.19.0`
- pnpm `>= 10`

> [!IMPORTANT]
> 请使用 `pnpm install`。仓库使用 `pnpm-lock.yaml`，默认以 pnpm 作为包管理器。

#### 安装依赖

```bash
pnpm install
```

#### 本地启动

```bash
export WECHAT_APP_ID=your-app-id
export WECHAT_APP_SECRET=your-app-secret
pnpm start
```

启动后访问：

```text
http://127.0.0.1:8787/
```

### 环境变量

| 变量名                 | 默认值                          | 说明                    |
| ---------------------- | ------------------------------- | ----------------------- |
| `PUBLISH_API_HOST`     | `0.0.0.0`                       | 服务监听地址            |
| `PUBLISH_API_PORT`     | `8787`                          | 服务监听端口            |
| `PUBLISH_API_DATA_DIR` | 当前工作目录下的 `.publish-api` | 任务持久化目录          |
| `WECHAT_APP_ID`        | -                               | 公众号 app id           |
| `WECHAT_APP_SECRET`    | -                               | 公众号 app secret       |
| `WECHAT_API_ORIGIN`    | `https://api.weixin.qq.com`     | 可选的微信 API 地址覆盖 |

### API 接口

#### `POST /jobs`

提交一篇待发布文章。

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

返回示例：

```json
{
  "jobId": "job_123",
  "status": "queued"
}
```

#### `GET /jobs/:id`

查询任务状态与发布结果。

#### `POST /preview`

仅渲染 Markdown，返回适配公众号预览的 HTML，不触发发布。

#### `GET /themes`

获取支持的主题列表。

### 支持的主题

内置主题包括：

- `default`
- `bytedance`
- `apple`
- `sports`
- `chinese`
- `grace`
- `simple`

额外还会加载 `markdown.com.cn` 主题，例如：

- `markdowncn-orange-heart`
- `markdowncn-ink-black`
- `markdowncn-purple-bloom`

### 图片支持

- 支持 `http://` 和 `https://` 远程图片
- 支持正文图片和 `coverUrl` 使用绝对路径本地文件
- 不支持 `./cover.png` 这类相对路径

### 开发命令

```bash
pnpm dev
pnpm test
pnpm run type-check
```

### 部署

#### Docker

```bash
docker build -t wechat-publish-api:latest .
docker run --rm -p 8787:8787 \
  -e WECHAT_APP_ID=your-app-id \
  -e WECHAT_APP_SECRET=your-app-secret \
  -v "$(pwd)/.publish-api:/data" \
  wechat-publish-api:latest
```

#### Kubernetes

示例清单位于 [`deploy/k8s/publish-api`](deploy/k8s/publish-api)。
