import path from 'node:path'
import process from 'node:process'

export interface PublishConfig {
  host: string
  port: number
  dataDir: string
  wechatAppId: string
  wechatAppSecret: string
  wechatApiOrigin: string
}

function parsePort(value: string | undefined): number {
  const raw = value ?? '8787'
  const port = Number(raw)
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PUBLISH_API_PORT: ${raw}`)
  }
  return port
}

export const publishConfig: PublishConfig = {
  host: process.env.PUBLISH_API_HOST ?? '0.0.0.0',
  port: parsePort(process.env.PUBLISH_API_PORT),
  dataDir: process.env.PUBLISH_API_DATA_DIR ?? path.join(process.cwd(), '.publish-api'),
  wechatAppId: process.env.WECHAT_APP_ID ?? '',
  wechatAppSecret: process.env.WECHAT_APP_SECRET ?? '',
  wechatApiOrigin: process.env.WECHAT_API_ORIGIN ?? 'https://api.weixin.qq.com',
}
