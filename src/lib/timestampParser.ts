import { formatDiffExplanation, formatVietnamDateTime } from './dateFormatter';
import type {
  ParsedTimestampEntry,
  ParseErrorInfo,
  ReelParseResult,
  TimestampFieldKey,
  TimestampUnit,
} from './types';

// Plausible Facebook Reel / video Unix range: 2008-01-01 to 2035-12-31 UTC
const MIN_UNIX_SECONDS = Math.floor(Date.UTC(2008, 0, 1) / 1000);
const MAX_UNIX_SECONDS = Math.floor(Date.UTC(2035, 11, 31, 23, 59, 59) / 1000);
const MIN_UNIX_MS = MIN_UNIX_SECONDS * 1000;
const MAX_UNIX_MS = MAX_UNIX_SECONDS * 1000;

const MAX_JSON_BLOCKS = 400;
const MAX_JSON_NODES = 250_000;
const MAX_MATCHES_PER_RULE = 500;

const PRIORITY_BY_FIELD: Record<TimestampFieldKey, number> = {
  'post_context.publish_time': 1,
  publish_time: 2,
  creation_time: 3,
  datePublished: 4,
  other_unix: 5,
};

const LABEL_BY_SOURCE_KEY: Record<string, string> = {
  'post_context.publish_time': 'Publish time',
  publish_time: 'Publish time',
  creation_time: 'Creation time',
  datePublished: 'Date published',
  created_time: 'Created time',
  published_time: 'Published time',
  video_publish_time: 'Video publish time',
  uploadDate: 'Upload date',
};

const NOT_FOUND_SUGGESTIONS: string[] = [
  'Hãy chắc chắn bạn đã mở đúng trang Reel.',
  'Nhấn Ctrl + U để mở mã nguồn.',
  'Nhấn Ctrl + A và Ctrl + C để sao chép toàn bộ mã nguồn.',
  'Dán lại toàn bộ nội dung vào ô kiểm tra.',
];

const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

const REEL_ID_VALUE_RE = /^\d{10,22}$/;

const FACEBOOK_MARKERS = [
  'facebook.com',
  'fbcdn.net',
  'fb://reel',
  '"__bbox"',
  'data-sjs',
  'post_context',
  'fb_dtsg',
  'BigPipe',
  'Comet',
  'content="Facebook"',
  "content='Facebook'",
  'og:site_name',
  'reel_id',
  'video_id',
  'fbsbx.com',
  'm.facebook',
  'web.facebook',
];

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function isIdentChar(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) || // a-z
    code === 95 // _
  );
}

function isLikelyFacebook(source: string): boolean {
  for (const marker of FACEBOOK_MARKERS) {
    if (source.includes(marker)) {
      return true;
    }
  }
  return /facebook/i.test(source.slice(0, Math.min(source.length, 200_000)));
}

export function normalizeTimestamp(raw: number): {
  unixSeconds: number;
  unixMs: number;
  unit: TimestampUnit;
} | null {
  if (!Number.isFinite(raw) || raw <= 0) {
    return null;
  }

  if (raw >= MIN_UNIX_SECONDS && raw <= MAX_UNIX_SECONDS) {
    const unixSeconds = Math.floor(raw);
    return {
      unixSeconds,
      unixMs: unixSeconds * 1000,
      unit: 'seconds',
    };
  }

  if (raw >= MIN_UNIX_MS && raw <= MAX_UNIX_MS) {
    const unixMs = Math.floor(raw);
    return {
      unixSeconds: Math.floor(unixMs / 1000),
      unixMs,
      unit: 'milliseconds',
    };
  }

  return null;
}

function parseIsoOrNumericTimestamp(
  value: unknown,
): {
  rawTimestamp: number;
  unixSeconds: number;
  unixMs: number;
  unit: TimestampUnit;
  contextHint?: string;
} | null {
  if (typeof value === 'number') {
    const normalized = normalizeTimestamp(value);
    if (!normalized) return null;
    return { rawTimestamp: value, ...normalized };
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (/^\d{10,13}$/.test(trimmed)) {
      const numeric = Number(trimmed);
      const normalized = normalizeTimestamp(numeric);
      if (!normalized) return null;
      return { rawTimestamp: numeric, ...normalized };
    }

    if (trimmed.length >= 10 && trimmed.length <= 40 && ISO_DATE_RE.test(trimmed)) {
      const parsedMs = Date.parse(trimmed);
      if (!Number.isNaN(parsedMs)) {
        const normalized = normalizeTimestamp(parsedMs);
        if (normalized) {
          return {
            rawTimestamp: normalized.unixSeconds,
            unixSeconds: normalized.unixSeconds,
            unixMs: normalized.unixMs,
            unit: 'seconds',
            contextHint: `ISO-8601: ${trimmed}`,
          };
        }
      }
    }
  }

  return null;
}

export function unescapeForScan(source: string): string {
  if (!source) return '';

  const hasBackslash = source.includes('\\');
  const hasHtmlQuote =
    source.includes('&quot;') ||
    source.includes('&#34;') ||
    source.includes('&#x22;') ||
    source.includes('&#X22;') ||
    source.includes('&#0');

  if (!hasBackslash && !hasHtmlQuote) {
    return source;
  }

  let out = source;
  if (hasHtmlQuote) {
    out = out.replace(/&quot;|&#0*34;|&#[xX]0*22;/g, '"');
  }
  if (hasBackslash) {
    out = out
      .replace(/\\+u0022/gi, '"')
      .replace(/\\+"/g, '"')
      .replace(/\\+\//g, '/');
  }
  return out;
}

function makeEntry(
  field: TimestampFieldKey,
  sourceKey: string,
  parsed: {
    rawTimestamp: number;
    unixSeconds: number;
    unixMs: number;
    unit: TimestampUnit;
    contextHint?: string;
  },
): ParsedTimestampEntry {
  const { dateVN, timeVN, dateTimeVN } = formatVietnamDateTime(parsed.unixMs);
  const label = LABEL_BY_SOURCE_KEY[sourceKey] ?? sourceKey;
  return {
    field,
    sourceKey,
    label,
    rawTimestamp: parsed.rawTimestamp,
    unixSeconds: parsed.unixSeconds,
    unixMs: parsed.unixMs,
    unit: parsed.unit,
    priority: PRIORITY_BY_FIELD[field],
    dateVN,
    timeVN,
    dateTimeVN,
    ...(parsed.contextHint ? { contextHint: parsed.contextHint } : {}),
  };
}

function addEntry(
  dedupe: Map<string, ParsedTimestampEntry>,
  field: TimestampFieldKey,
  sourceKey: string,
  value: unknown,
): boolean {
  const parsed = parseIsoOrNumericTimestamp(value);
  if (!parsed) return false;

  const dedupeKey = `${field}:${parsed.unixSeconds}`;
  const existing = dedupe.get(dedupeKey);
  if (existing) {
    // Prefer entry with richer sourceKey or millisecond precision hint if identical field+second.
    if (!existing.contextHint && parsed.contextHint) {
      dedupe.set(dedupeKey, makeEntry(field, sourceKey, parsed));
    }
    return true;
  }

  dedupe.set(dedupeKey, makeEntry(field, sourceKey, parsed));
  return true;
}

function firstNonWhitespaceChar(source: string): string {
  for (let i = 0; i < source.length; i++) {
    const code = source.charCodeAt(i);
    if (code > 32 && code !== 0xfeff) {
      return source[i];
    }
  }
  return '';
}

function hasNonWhitespace(source: string): boolean {
  return firstNonWhitespaceChar(source) !== '';
}

function extractReelIdFromText(text: string): string | null {
  const patterns: RegExp[] = [
    /"reel_id"\s*:\s*"?(\d{10,22})"?/g,
    /fb:\/\/reel\/(\d{10,22})/gi,
    /facebook\.com\/reel\/(\d{10,22})/gi,
    /(?:property|name)=["']og:url["'][^>]{0,300}?content=["'][^"']*?\/(?:reel|videos)\/(\d{10,22})/gi,
    /rel=["']canonical["'][^>]{0,300}?href=["'][^"']*?\/(?:reel|videos)\/(\d{10,22})/gi,
    /\/reel\/(\d{10,22})(?=[^\d]|$)/gi,
    /"video_id"\s*:\s*"?(\d{10,22})"?/g,
    /"videoId"\s*:\s*"?(\d{10,22})"?/g,
    /"content_id"\s*:\s*"?(\d{10,22})"?/g,
    /\breel_id\s*[:=]\s*["']?(\d{10,22})["']?/g,
    /\bvideo_id\s*[:=]\s*["']?(\d{10,22})["']?/g,
  ];

  for (const regex of patterns) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const candidate = match[1];
      if (candidate && REEL_ID_VALUE_RE.test(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

export function extractReelId(source: string): string | null {
  if (!source) return null;
  const fromOriginal = extractReelIdFromText(source);
  if (fromOriginal) return fromOriginal;

  const unescaped = unescapeForScan(source);
  if (unescaped !== source) {
    return extractReelIdFromText(unescaped);
  }
  return null;
}

interface JsonWalkResult {
  reelId: string | null;
}

function traverseJsonValue(
  root: unknown,
  dedupe: Map<string, ParsedTimestampEntry>,
  nodeCounter: { count: number },
): JsonWalkResult {
  const stack: Array<{ value: unknown; parentKey: string }> = [
    { value: root, parentKey: '' },
  ];
  let reelId: string | null = null;
  let fallbackVideoId: string | null = null;

  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) break;
    const { value, parentKey } = item;

    if (value === null || typeof value !== 'object') {
      continue;
    }

    nodeCounter.count += 1;
    if (nodeCounter.count > MAX_JSON_NODES) {
      break;
    }

    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const el = value[i];
        if (el !== null && typeof el === 'object') {
          stack.push({ value: el, parentKey: '' });
        }
      }
      continue;
    }

    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const prop = obj[key];

      if (key === 'post_context' && prop !== null && typeof prop === 'object' && !Array.isArray(prop)) {
        const postContext = prop as Record<string, unknown>;
        if ('publish_time' in postContext) {
          addEntry(
            dedupe,
            'post_context.publish_time',
            'post_context.publish_time',
            postContext.publish_time,
          );
        }
        stack.push({ value: prop, parentKey: 'post_context' });
        continue;
      }

      if (key === 'publish_time') {
        if (parentKey === 'post_context') {
          addEntry(dedupe, 'post_context.publish_time', 'post_context.publish_time', prop);
        } else {
          addEntry(dedupe, 'publish_time', 'publish_time', prop);
        }
      } else if (key === 'post_context.publish_time') {
        addEntry(dedupe, 'post_context.publish_time', 'post_context.publish_time', prop);
      } else if (key === 'creation_time') {
        addEntry(dedupe, 'creation_time', 'creation_time', prop);
      } else if (key === 'datePublished') {
        addEntry(dedupe, 'datePublished', 'datePublished', prop);
      } else if (
        key === 'created_time' ||
        key === 'published_time' ||
        key === 'video_publish_time' ||
        key === 'uploadDate'
      ) {
        addEntry(dedupe, 'other_unix', key, prop);
      } else if (key === 'reel_id' && !reelId) {
        const str = typeof prop === 'string' || typeof prop === 'number' ? String(prop) : '';
        if (REEL_ID_VALUE_RE.test(str)) {
          reelId = str;
        }
      } else if ((key === 'video_id' || key === 'videoId' || key === 'content_id') && !fallbackVideoId) {
        const str = typeof prop === 'string' || typeof prop === 'number' ? String(prop) : '';
        if (REEL_ID_VALUE_RE.test(str)) {
          fallbackVideoId = str;
        }
      }

      if (prop !== null && typeof prop === 'object') {
        stack.push({ value: prop, parentKey: key });
      }
    }
  }

  return { reelId: reelId ?? fallbackVideoId };
}

function scanJsonBlocks(
  source: string,
  dedupe: Map<string, ParsedTimestampEntry>,
): string | null {
  const nodeCounter = { count: 0 };
  let foundReelId: string | null = null;

  // Case 1: entire input is JSON (object or array).
  const firstChar = firstNonWhitespaceChar(source);
  if (firstChar === '{' || firstChar === '[') {
    try {
      const parsed = JSON.parse(source);
      const walked = traverseJsonValue(parsed, dedupe, nodeCounter);
      if (walked.reelId) foundReelId = walked.reelId;
      return foundReelId;
    } catch {
      // Fall through to script/regex scanning if input isn't strict JSON.
    }
  }

  // Case 2: extract <script type="application/json"> / <script type="application/ld+json"> blocks.
  const openTagRe = /<script\b[^>]{0,1000}>/gi;
  let blocksScanned = 0;
  let match: RegExpExecArray | null;

  while ((match = openTagRe.exec(source)) !== null) {
    const tag = match[0];
    if (!/application\/(?:ld\+)?json/i.test(tag)) {
      continue;
    }

    const contentStart = match.index + tag.length;
    let contentEnd = source.indexOf('</script', contentStart);
    if (contentEnd === -1) {
      contentEnd = source.indexOf('</SCRIPT', contentStart);
    }
    if (contentEnd === -1) {
      break;
    }

    // Advance regex past this script block.
    openTagRe.lastIndex = contentEnd + 8;

    const rawJson = source.slice(contentStart, contentEnd).trim();
    if (!rawJson || (rawJson[0] !== '{' && rawJson[0] !== '[')) {
      continue;
    }

    blocksScanned += 1;
    if (blocksScanned > MAX_JSON_BLOCKS || nodeCounter.count > MAX_JSON_NODES) {
      break;
    }

    try {
      const parsed = JSON.parse(rawJson);
      const walked = traverseJsonValue(parsed, dedupe, nodeCounter);
      if (walked.reelId && !foundReelId) {
        foundReelId = walked.reelId;
      }
    } catch {
      // Non-strict or truncated JSON block; regex pass handles it.
    }
  }

  return foundReelId;
}

function scanTextWithRegex(
  text: string,
  dedupe: Map<string, ParsedTimestampEntry>,
): void {
  const consumedPublishTimeIndices = new Set<number>();

  // Priority 1a: nested object pattern {"post_context":{... "publish_time": 1707313751 ...}}
  // Uses a bounded non-nested character class to guarantee linear runtime (no ReDoS).
  const postContextNestedRe =
    /"post_context"\s*:\s*\{[^{}]{0,600}?"publish_time"\s*:\s*"?(\d{10,13})"?/g;
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = postContextNestedRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    const rawNum = Number(match[1]);
    addEntry(dedupe, 'post_context.publish_time', 'post_context.publish_time', rawNum);
    const keyOffset = match[0].lastIndexOf('publish_time');
    if (keyOffset !== -1) {
      consumedPublishTimeIndices.add(match.index + keyOffset);
    }
  }

  // Priority 1b: direct dotted path post_context.publish_time: 1707313751
  const postContextDottedRe =
    /post_context\.publish_time["']?\s*[:=]\s*["']?(\d{10,13})["']?/g;
  count = 0;
  while ((match = postContextDottedRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    addEntry(dedupe, 'post_context.publish_time', 'post_context.publish_time', Number(match[1]));
    const keyOffset = match[0].indexOf('publish_time');
    if (keyOffset !== -1) {
      consumedPublishTimeIndices.add(match.index + keyOffset);
    }
  }

  // Priority 2: standalone publish_time (skipping post_context.publish_time occurrences & prefixed keys like video_publish_time)
  const publishTimeRe = /publish_time["']?\s*[:=]\s*["']?(\d{10,13})["']?/g;
  count = 0;
  while ((match = publishTimeRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    const idx = match.index;
    if (consumedPublishTimeIndices.has(idx)) {
      continue;
    }
    const prevChar = idx > 0 ? text[idx - 1] : '';
    if (isIdentChar(prevChar)) {
      continue;
    }
    if (prevChar === '.' && idx >= 13 && text.slice(idx - 13, idx - 1) === 'post_context') {
      continue;
    }
    // Check that this match is not directly inside a "post_context": { ... } window on the same unnested object.
    const rawNum = Number(match[1]);
    addEntry(dedupe, 'publish_time', 'publish_time', rawNum);
  }

  // Priority 3: creation_time
  const creationTimeRe = /creation_time["']?\s*[:=]\s*["']?(\d{10,13})["']?/g;
  count = 0;
  while ((match = creationTimeRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    const prevChar = match.index > 0 ? text[match.index - 1] : '';
    if (isIdentChar(prevChar)) {
      continue;
    }
    addEntry(dedupe, 'creation_time', 'creation_time', Number(match[1]));
  }

  // Priority 4a: datePublished as JSON key/value (numeric Unix or ISO-8601)
  const datePublishedRe = /datePublished["']?\s*[:=]\s*["']?([^"',}\]\s]{8,40})["']?/g;
  count = 0;
  while ((match = datePublishedRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    const prevChar = match.index > 0 ? text[match.index - 1] : '';
    if (isIdentChar(prevChar)) {
      continue;
    }
    addEntry(dedupe, 'datePublished', 'datePublished', match[1]);
  }

  // Priority 4b: HTML meta tags itemprop="datePublished" / property="article:published_time"
  const metaDateRe =
    /<meta\b[^>]{0,250}?(?:itemprop|property)=["'](?:datePublished|article:published_time)["'][^>]{0,250}?content=["']([^"']{8,40})["']/gi;
  count = 0;
  while ((match = metaDateRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    addEntry(dedupe, 'datePublished', 'datePublished', match[1]);
  }

  // Priority 5: related Reel Unix timestamp fields / uploadDate
  const relatedFieldsRe =
    /(created_time|published_time|video_publish_time|uploadDate)["']?\s*[:=]\s*["']?([^"',}\]\s]{8,40})["']?/g;
  count = 0;
  while ((match = relatedFieldsRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    const prevChar = match.index > 0 ? text[match.index - 1] : '';
    if (isIdentChar(prevChar)) {
      continue;
    }
    const sourceKey = match[1];
    addEntry(dedupe, 'other_unix', sourceKey, match[2]);
  }

  // Also check HTML meta uploadDate
  const metaUploadRe =
    /<meta\b[^>]{0,250}?itemprop=["']uploadDate["'][^>]{0,250}?content=["']([^"']{8,40})["']/gi;
  count = 0;
  while ((match = metaUploadRe.exec(text)) !== null) {
    if (++count > MAX_MATCHES_PER_RULE) break;
    addEntry(dedupe, 'other_unix', 'uploadDate', match[1]);
  }
}

function buildErrorResult(
  error: ParseErrorInfo,
  options: {
    isLikelyFacebookSource: boolean;
    inputLength: number;
    reelId: string | null;
    startMs: number;
  },
): ReelParseResult {
  return {
    found: false,
    primary: null,
    allTimestamps: [],
    creationTime: null,
    publishTime: null,
    diffSeconds: null,
    diffExplanation: null,
    reelId: options.reelId,
    isLikelyFacebookSource: options.isLikelyFacebookSource,
    inputLength: options.inputLength,
    durationMs: Math.max(0, Math.round((nowMs() - options.startMs) * 100) / 100),
    error,
    warnings: [],
  };
}

export function parseReelSource(rawSource: string): ReelParseResult {
  const startMs = nowMs();
  const inputLength = rawSource ? rawSource.length : 0;

  if (!rawSource || !hasNonWhitespace(rawSource)) {
    return buildErrorResult(
      {
        code: 'EMPTY',
        title: 'Chưa có nội dung mã nguồn để kiểm tra.',
        message: 'Vui lòng dán toàn bộ mã nguồn Facebook Reel (Ctrl + U) vào ô nhập liệu.',
        suggestions: NOT_FOUND_SUGGESTIONS,
      },
      {
        isLikelyFacebookSource: false,
        inputLength,
        reelId: null,
        startMs,
      },
    );
  }

  const dedupe = new Map<string, ParsedTimestampEntry>();
  const jsonReelId = scanJsonBlocks(rawSource, dedupe);

  // Unescape once and run fast linear regex pass across the normalized view.
  const unescaped = unescapeForScan(rawSource);
  scanTextWithRegex(unescaped, dedupe);

  // Also check if an entry was already recorded as post_context.publish_time AND standalone publish_time
  // with the exact same unixSeconds (e.g., complex nested JSON with an unescaped regex pass overlap).
  const postContextSeconds = new Set<number>();
  for (const entry of dedupe.values()) {
    if (entry.field === 'post_context.publish_time') {
      postContextSeconds.add(entry.unixSeconds);
    }
  }
  for (const [key, entry] of dedupe.entries()) {
    if (entry.field === 'publish_time' && postContextSeconds.has(entry.unixSeconds)) {
      dedupe.delete(key);
    }
  }

  const reelId =
    jsonReelId ??
    extractReelIdFromText(rawSource) ??
    (unescaped !== rawSource ? extractReelIdFromText(unescaped) : null);

  const isLikelyFacebookSource =
    isLikelyFacebook(rawSource) || (unescaped !== rawSource && isLikelyFacebook(unescaped));

  const allTimestamps = Array.from(dedupe.values()).sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    return a.unixSeconds - b.unixSeconds;
  });

  if (allTimestamps.length === 0) {
    const trimmedLength = inputLength < 200 ? rawSource.trim().length : inputLength;

    if (trimmedLength < 20) {
      return buildErrorResult(
        {
          code: 'TOO_SHORT',
          title: 'Nội dung dán vào quá ngắn.',
          message:
            'Đoạn văn bản này không đủ để chứa mã nguồn trang Facebook Reel. Bạn cần sao chép toàn bộ mã nguồn trang.',
          suggestions: NOT_FOUND_SUGGESTIONS,
        },
        {
          isLikelyFacebookSource,
          inputLength,
          reelId,
          startMs,
        },
      );
    }

    if (!isLikelyFacebookSource) {
      return buildErrorResult(
        {
          code: 'NOT_FACEBOOK',
          title: 'Nội dung này có vẻ không phải mã nguồn Facebook Reel.',
          message:
            'Không nhận diện được dấu hiệu mã nguồn Facebook và cũng không tìm thấy thông tin ngày đăng hợp lệ.',
          suggestions: NOT_FOUND_SUGGESTIONS,
        },
        {
          isLikelyFacebookSource: false,
          inputLength,
          reelId,
          startMs,
        },
      );
    }

    return buildErrorResult(
      {
        code: 'NOT_FOUND',
        title: 'Không tìm thấy thông tin ngày đăng trong mã nguồn này.',
        message:
          'Mã nguồn có dấu hiệu thuộc Facebook nhưng không chứa các trường timestamp hợp lệ như post_context.publish_time, publish_time, creation_time hoặc datePublished.',
        suggestions: NOT_FOUND_SUGGESTIONS,
      },
      {
        isLikelyFacebookSource: true,
        inputLength,
        reelId,
        startMs,
      },
    );
  }

  const primary = allTimestamps[0];
  const publishTime =
    allTimestamps.find(
      (entry) => entry.field === 'post_context.publish_time' || entry.field === 'publish_time',
    ) ?? null;
  const creationTime =
    allTimestamps.find((entry) => entry.field === 'creation_time') ?? null;

  let diffSeconds: number | null = null;
  let diffExplanation: string | null = null;
  if (creationTime && creationTime !== primary) {
    const diff = formatDiffExplanation(primary, creationTime);
    diffSeconds = diff.diffSeconds;
    diffExplanation = diff.explanation;
  }

  const warnings: string[] = [];
  const distinctPublishValues = new Set(
    allTimestamps
      .filter((e) => e.field === 'post_context.publish_time' || e.field === 'publish_time')
      .map((e) => e.unixSeconds),
  );
  if (distinctPublishValues.size > 1) {
    warnings.push(
      `Phát hiện ${distinctPublishValues.size} mốc thời gian xuất bản khác nhau trong mã nguồn. Hệ thống ưu tiên hiển thị mốc từ ${primary.sourceKey} (${primary.dateTimeVN}).`,
    );
  }

  if (inputLength > 20 * 1024 * 1024) {
    warnings.push(
      'Mã nguồn có dung lượng rất lớn (>20 MB). Kết quả đã được trích xuất trên trình duyệt.',
    );
  }

  return {
    found: true,
    primary,
    allTimestamps,
    creationTime,
    publishTime,
    diffSeconds,
    diffExplanation,
    reelId,
    isLikelyFacebookSource,
    inputLength,
    durationMs: Math.max(0, Math.round((nowMs() - startMs) * 100) / 100),
    error: null,
    warnings,
  };
}
