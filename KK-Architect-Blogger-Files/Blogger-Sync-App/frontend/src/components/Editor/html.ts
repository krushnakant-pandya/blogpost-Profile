/** Elements the Compose view (TipTap schema) cannot represent; switching to Compose would simplify them. */
const UNSUPPORTED = /<(div|span|iframe|table|style|script|font|video|audio|figure|section|article|aside|form|input|button|svg|object|embed)\b/i

export function unsupportedTags(html: string): string[] {
  const found = new Set<string>()
  const re = new RegExp(UNSUPPORTED.source, 'gi')
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) found.add(m[1].toLowerCase())
  return [...found]
}

/** Pretty-prints block-level HTML for the HTML view (one block per line). */
export function formatHtml(html: string) {
  return html
    .replace(/>\s*</g, '><')
    .replace(/<(\/(p|h[1-6]|ul|ol|li|blockquote|pre|table|tr|div)|br\s*\/?|hr\s*\/?)>/gi, m => m + '\n')
    .replace(/(<(ul|ol|blockquote)[^>]*>)/gi, '$1\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}
