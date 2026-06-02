export interface WechatArticleInput {
  title: string
  author?: string
  digest?: string
  content: string
  contentSourceUrl?: string
  thumbMediaId: string
  needOpenComment?: 0 | 1
  onlyFansCanComment?: 0 | 1
}

export interface WechatClientOptions {
  appId: string
  appSecret: string
  fetchImpl?: typeof fetch
  apiOrigin?: string
}

interface AccessTokenResponse {
  access_token: string
  expires_in: number
}

interface DraftResponse {
  media_id: string
}

interface PublishResponse {
  publish_id: string
  msg_data_id?: string
  article_url?: string
}

export interface WechatClient {
  getAccessToken: () => Promise<string>
  uploadImage: (file: Blob, filename?: string) => Promise<string>
  uploadMaterialImage: (file: Blob, filename?: string) => Promise<string>
  createDraft: (article: WechatArticleInput) => Promise<string>
  submitPublish: (mediaId: string) => Promise<PublishResponse>
}

export function createWeChatClient(options: WechatClientOptions): WechatClient {
  const fetchImpl = options.fetchImpl ?? fetch
  const apiOrigin = options.apiOrigin ?? 'https://api.weixin.qq.com'
  let cachedToken: { value: string, expiresAt: number } | null = null

  async function getAccessToken(): Promise<string> {
    if (cachedToken && cachedToken.expiresAt > Date.now()) {
      return cachedToken.value
    }

    const response = await fetchJson<AccessTokenResponse>(`${apiOrigin}/cgi-bin/stable_token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'client_credential',
        appid: options.appId,
        secret: options.appSecret,
      }),
    })

    cachedToken = {
      value: response.access_token,
      expiresAt: Date.now() + Math.max(response.expires_in - 60, 1) * 1000,
    }

    return cachedToken.value
  }

  async function uploadImage(file: Blob, filename = 'image.png'): Promise<string> {
    const token = await getAccessToken()
    const form = new FormData()
    form.append('media', file, filename)

    const response = await fetchJson<{ url?: string }>(`${apiOrigin}/cgi-bin/media/uploadimg?access_token=${token}`, {
      method: 'POST',
      body: form,
    })

    if (!response.url) {
      throw new Error('WeChat image upload did not return url')
    }

    return response.url
  }

  async function createDraft(article: WechatArticleInput): Promise<string> {
    const token = await getAccessToken()
    const response = await fetchJson<DraftResponse>(`${apiOrigin}/cgi-bin/draft/add?access_token=${token}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        articles: [{
          title: article.title,
          author: article.author,
          digest: article.digest,
          content: article.content,
          content_source_url: article.contentSourceUrl,
          thumb_media_id: article.thumbMediaId,
          need_open_comment: article.needOpenComment,
          only_fans_can_comment: article.onlyFansCanComment,
        }],
      }),
    })

    return response.media_id
  }

  async function uploadMaterialImage(file: Blob, filename = 'cover.png'): Promise<string> {
    const token = await getAccessToken()
    const form = new FormData()
    form.append('media', file, filename)

    const response = await fetchJson<{ media_id?: string }>(`${apiOrigin}/cgi-bin/material/add_material?access_token=${token}&type=image`, {
      method: 'POST',
      body: form,
    })

    if (!response.media_id) {
      throw new Error('WeChat material upload did not return media_id')
    }

    return response.media_id
  }

  async function submitPublish(mediaId: string): Promise<PublishResponse> {
    const token = await getAccessToken()
    return await fetchJson<PublishResponse>(`${apiOrigin}/cgi-bin/freepublish/submit?access_token=${token}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        media_id: mediaId,
      }),
    })
  }

  return {
    getAccessToken,
    uploadImage,
    uploadMaterialImage,
    createDraft,
    submitPublish,
  }

  async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
    const response = await fetchImpl(url, init)
    if (!response.ok) {
      throw new Error(`WeChat request failed: ${response.status}`)
    }

    const json = await response.json() as T & { errcode?: number, errmsg?: string }
    if (typeof json === 'object' && json !== null && 'errcode' in json && json.errcode) {
      throw new Error(`WeChat API error ${json.errcode}: ${json.errmsg ?? 'unknown error'}`)
    }

    return json as T
  }
}
