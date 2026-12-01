function cleanWikitext(value) {
  return value
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref\s*>/gi, ' ')
    .replace(/<ref\b[^>]*\/\s*>/gi, ' ')
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/<\/?[^>]+>/g, ' ')
    .replace(/-->/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractHasbroAlias(wikitext) {
  const aliases = wikitext.match(
    /\|AKA\s*=\s*([\s\S]*?)(?=\n\|[^=]+\s*=|\n}})/i,
  )?.[1]
  if (!aliases) return undefined

  const hasbroMarker =
    /\(\s*(?:\[\[\s*Hasbro(?:\|[^\]]+)?\s*\]\]|Hasbro)\s*\)/i

  return aliases
    .split(/<br\s*\/?>/i)
    .map((alias) => {
      const uncommentedAlias = alias.replace(/<!--[\s\S]*?-->/g, '')
      if (!hasbroMarker.test(uncommentedAlias)) return undefined
      return cleanWikitext(uncommentedAlias.replace(hasbroMarker, ''))
    })
    .find(Boolean)
}
