// Lightweight edge-compatible iconv-lite shim for Cloudflare Workers
// Avoids iconv-lite@0.4.x CommonJS `require('./streams')` crash under Wrangler esbuild.

function normalizeEncoding(enc: string): string {
  const clean = String(enc || 'utf8')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (clean === 'utf8' || clean === 'unicode11utf8') return 'utf-8';
  if (clean === 'latin1' || clean === 'iso88591' || clean === 'binary') return 'latin1';
  if (clean === 'ascii' || clean === 'usascii') return 'ascii';
  if (clean === 'utf16le' || clean === 'ucs2') return 'utf-16le';
  if (clean === 'utf16be') return 'utf-16be';
  return clean;
}

export function encodingExists(encoding: string): boolean {
  const norm = normalizeEncoding(encoding);
  return (
    norm === 'utf-8' ||
    norm === 'latin1' ||
    norm === 'ascii' ||
    norm === 'utf-16le' ||
    norm === 'utf-16be'
  );
}

export function decode(
  buf: Uint8Array | Buffer,
  encoding = 'utf-8',
  _options?: Record<string, unknown>
): string {
  const norm = normalizeEncoding(encoding);
  if (norm === 'latin1') {
    return Buffer.from(buf).toString('latin1');
  }
  if (norm === 'ascii') {
    return Buffer.from(buf).toString('ascii');
  }
  if (norm === 'utf-16le') {
    return Buffer.from(buf).toString('utf16le');
  }
  const decoder = new TextDecoder(norm === 'utf-16be' ? 'utf-16be' : 'utf-8');
  return decoder.decode(buf);
}

export function encode(
  str: string,
  encoding = 'utf-8',
  _options?: Record<string, unknown>
): Buffer {
  const norm = normalizeEncoding(encoding);
  if (norm === 'latin1') return Buffer.from(String(str), 'latin1');
  if (norm === 'ascii') return Buffer.from(String(str), 'ascii');
  if (norm === 'utf-16le') return Buffer.from(String(str), 'utf16le');
  return Buffer.from(String(str), 'utf8');
}

export function getDecoder(encoding = 'utf-8', _options?: Record<string, unknown>) {
  const norm = normalizeEncoding(encoding);
  const decoder = new TextDecoder(
    norm === 'utf-16le'
      ? 'utf-16le'
      : norm === 'utf-16be'
      ? 'utf-16be'
      : norm === 'latin1'
      ? 'iso-8859-1'
      : 'utf-8'
  );
  return {
    write(buf: Uint8Array): string {
      return decoder.decode(buf, { stream: true });
    },
    end(): string {
      return decoder.decode();
    },
  };
}

export function getEncoder(encoding = 'utf-8', _options?: Record<string, unknown>) {
  return {
    write(str: string): Buffer {
      return encode(str, encoding);
    },
    end(): Buffer | undefined {
      return undefined;
    },
  };
}

export default {
  encodingExists,
  decode,
  encode,
  getDecoder,
  getEncoder,
};
