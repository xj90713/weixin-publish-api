const IMAGE_TAG_REGEX = /<img[^>]+src="([^"]+)"[^>]*>/g

export function extractImageSources(html: string): string[] {
  const sources = new Set<string>()

  for (const match of html.matchAll(IMAGE_TAG_REGEX)) {
    if (match[1]) {
      sources.add(match[1])
    }
  }

  return [...sources]
}

export async function replaceImageSources(
  html: string,
  upload: (source: string) => Promise<string>,
): Promise<string> {
  const replacements = new Map<string, string>()

  for (const source of extractImageSources(html)) {
    replacements.set(source, await upload(source))
  }

  return html.replace(IMAGE_TAG_REGEX, (match, source: string) => {
    const uploaded = replacements.get(source)
    if (!uploaded) {
      return match
    }
    return match.replace(`src="${source}"`, `src="${uploaded}"`)
  })
}
