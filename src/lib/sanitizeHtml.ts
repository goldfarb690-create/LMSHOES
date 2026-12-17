const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  'ul',
  'ol',
  'li',
  'p',
  'br',
  'div',
  'span',
  'h2',
  'h3',
]);

const SAFE_STYLE_PROPS = new Map<string, RegExp>([
  ['font-size', /^(1[0-9]|2[0-9]|3[0-6])px$/],
  ['font-weight', /^(normal|bold|[4-7]00)$/],
  ['font-style', /^(normal|italic)$/],
  ['text-decoration', /^(none|underline)$/],
]);

export function sanitizeStyleAttribute(styleValue: string): string {
  const safeParts: string[] = [];
  for (const decl of styleValue.split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim().toLowerCase();
    const rule = SAFE_STYLE_PROPS.get(prop);
    if (rule && rule.test(val)) {
      safeParts.push(`${prop}: ${val}`);
    }
  }
  return safeParts.join('; ');
}

/**
 * Pure string-based HTML sanitizer safe for both Node.js and browser environments.
 * Strips scripts/styles/event handlers and keeps only safe rich-text formatting tags.
 */
export function sanitizeRichTextHtml(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';

  // Remove dangerous block tags and their inner content completely
  let cleaned = raw
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*\/?>/gi, '');

  // Strip HTML comments
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '');

  // Filter every remaining tag against ALLOWED_TAGS and safe inline styles
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (full, tagRaw, attrsRaw) => {
    const tag = String(tagRaw).toLowerCase();
    const isClosing = full.startsWith('</');

    if (tag === 'font') {
      if (isClosing) return '</span>';
      const sizeMatch = String(attrsRaw).match(/size\s*=\s*["']?([1-7])["']?/i);
      const pxMap: Record<string, string> = {
        '1': '11px',
        '2': '13px',
        '3': '14px',
        '4': '16px',
        '5': '18px',
        '6': '22px',
        '7': '28px',
      };
      const px = sizeMatch ? pxMap[sizeMatch[1]] || '14px' : '14px';
      return `<span style="font-size: ${px}">`;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }

    if (isClosing) {
      return tag === 'br' ? '' : `</${tag}>`;
    }

    if (tag === 'br') {
      return '<br />';
    }

    let safeAttr = '';
    if (tag === 'span' || tag === 'p' || tag === 'div' || tag === 'h2' || tag === 'h3') {
      const styleMatch = String(attrsRaw).match(/style\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const styleText = styleMatch ? styleMatch[1] ?? styleMatch[2] ?? '' : '';
      const sanitizedStyle = sanitizeStyleAttribute(styleText);
      if (sanitizedStyle) {
        safeAttr = ` style="${sanitizedStyle}"`;
      }
    }

    return `<${tag}${safeAttr}>`;
  });

  return cleaned.trim();
}

export function stripHtmlTags(input: string): string {
  return String(input || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h2|h3)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
