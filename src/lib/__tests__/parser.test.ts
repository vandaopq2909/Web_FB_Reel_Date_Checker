import { describe, expect, it } from 'vitest';
import {
  buildCopyReport,
  formatDiffExplanation,
  formatVietnamDateTime,
  TIMEZONE_LABEL,
  TIMEZONE_VN,
} from '../dateFormatter';
import {
  extractReelId,
  normalizeTimestamp,
  parseReelSource,
  unescapeForScan,
} from '../timestampParser';

describe('dateFormatter', () => {
  it('exposes Vietnam timezone constants', () => {
    expect(TIMEZONE_VN).toBe('Asia/Ho_Chi_Minh');
    expect(TIMEZONE_LABEL).toBe('GMT+7 (Việt Nam)');
  });

  it('formats timestamps accurately in Asia/Ho_Chi_Minh (GMT+7)', () => {
    expect(formatVietnamDateTime(1707313751 * 1000)).toEqual({
      dateVN: '07/02/2024',
      timeVN: '20:49:11',
      dateTimeVN: '07/02/2024 20:49:11',
    });

    expect(formatVietnamDateTime(1707313757 * 1000)).toEqual({
      dateVN: '07/02/2024',
      timeVN: '20:49:17',
      dateTimeVN: '07/02/2024 20:49:17',
    });
  });

  it('never renders midnight as 24:xx in GMT+7', () => {
    // 2024-02-07T17:00:00Z === 2024-02-08 00:00:00 GMT+7
    const midnightUtcMs = Date.UTC(2024, 1, 7, 17, 0, 0);
    expect(formatVietnamDateTime(midnightUtcMs)).toEqual({
      dateVN: '08/02/2024',
      timeVN: '00:00:00',
      dateTimeVN: '08/02/2024 00:00:00',
    });

    const justAfterMidnightMs = Date.UTC(2024, 1, 7, 17, 5, 9);
    expect(formatVietnamDateTime(justAfterMidnightMs)).toEqual({
      dateVN: '08/02/2024',
      timeVN: '00:05:09',
      dateTimeVN: '08/02/2024 00:05:09',
    });
  });

  it('builds a clean Vietnamese clipboard report', () => {
    const source = `
      <script type="application/json" data-sjs>
        {"reel_id":"1065177128093176","post_context":{"publish_time":1707313751},"creation_time":1707313757}
      </script>
    `;
    const result = parseReelSource(source);
    const report = buildCopyReport(result);

    expect(report).toContain('07/02/2024');
    expect(report).toContain('20:49:11');
    expect(report).toContain('GMT+7 (Việt Nam)');
    expect(report).toContain('1707313751');
    expect(report).toContain('20:49:17');
    expect(report).toContain('1065177128093176');
    expect(report).toContain('6 giây');
    expect(report).toContain('Chi tiết các mốc thời gian tìm thấy:');
  });

  it('explains timestamp differences without altering timestamps', () => {
    const result = parseReelSource(
      '{"post_context":{"publish_time":1707313751},"creation_time":1707313757}',
    );
    expect(result.primary).not.toBeNull();
    expect(result.creationTime).not.toBeNull();
    const diff = formatDiffExplanation(result.primary!, result.creationTime!);
    expect(diff.diffSeconds).toBe(6);
    expect(diff.explanation).toContain('6 giây');
    expect(diff.explanation).toContain('20:49:11');
    expect(diff.explanation).toContain('20:49:17');
  });
});

describe('normalizeTimestamp & unescapeForScan', () => {
  it('normalizes 10-digit seconds and 13-digit milliseconds', () => {
    expect(normalizeTimestamp(1707313751)).toEqual({
      unixSeconds: 1707313751,
      unixMs: 1707313751000,
      unit: 'seconds',
    });

    expect(normalizeTimestamp(1707313751000)).toEqual({
      unixSeconds: 1707313751,
      unixMs: 1707313751000,
      unit: 'milliseconds',
    });
  });

  it('rejects out-of-range and invalid timestamps', () => {
    expect(normalizeTimestamp(0)).toBeNull();
    expect(normalizeTimestamp(-1707313751)).toBeNull();
    expect(normalizeTimestamp(123456)).toBeNull();
    expect(normalizeTimestamp(9999999999)).toBeNull();
    expect(normalizeTimestamp(Number.NaN)).toBeNull();
  });

  it('safely unescapes JSON quotes, double escapes, HTML entities, and unicode quotes', () => {
    expect(unescapeForScan('\\"post_context\\":{\\"publish_time\\":1707313751}')).toBe(
      '"post_context":{"publish_time":1707313751}',
    );
    expect(unescapeForScan('\\\\\\"post_context\\\\\\":{\\\\\\"publish_time\\\\\\":1707313751}')).toBe(
      '"post_context":{"publish_time":1707313751}',
    );
    expect(unescapeForScan('&quot;publish_time&quot;:1707313751')).toBe(
      '"publish_time":1707313751',
    );
    expect(unescapeForScan('\\u0022publish_time\\u0022:1707313751')).toBe(
      '"publish_time":1707313751',
    );
    expect(unescapeForScan('https:\\/\\/www.facebook.com\\/reel\\/1065177128093176')).toBe(
      'https://www.facebook.com/reel/1065177128093176',
    );
  });
});

describe('extractReelId', () => {
  it('extracts reel ID from URL, JSON fields, and mobile deep links', () => {
    expect(extractReelId('https://www.facebook.com/reel/1065177128093176')).toBe(
      '1065177128093176',
    );
    expect(extractReelId('{"video_id":"1065177128093176"}')).toBe('1065177128093176');
    expect(extractReelId('{"reel_id":"1065177128093176"}')).toBe('1065177128093176');
    expect(extractReelId('{"videoId":"1065177128093176"}')).toBe('1065177128093176');
    expect(extractReelId('<meta property="og:url" content="https://www.facebook.com/reel/1065177128093176/" />')).toBe(
      '1065177128093176',
    );
    expect(extractReelId('fb://reel/1065177128093176')).toBe('1065177128093176');
    expect(extractReelId('{"content_id":"1065177128093176"}')).toBe('1065177128093176');
  });

  it('ignores too-short IDs', () => {
    expect(extractReelId('{"video_id":"12345"}')).toBeNull();
  });
});

describe('parseReelSource', () => {
  it('passes mandatory test case with exact date, times, diff, and timezone', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta property="og:site_name" content="Facebook" />
          <meta property="og:url" content="https://www.facebook.com/reel/1065177128093176/" />
        </head>
        <body>
          <script type="application/json" data-sjs>
            {
              "require": [
                ["ScheduledServerJS", "handle", null, [{
                  "__bbox": {
                    "result": {
                      "data": {
                        "video": {
                          "video_id": "1065177128093176",
                          "creation_time": 1707313757,
                          "post_context": {
                            "publish_time": 1707313751
                          }
                        }
                      }
                    }
                  }
                }]]
              ]
            }
          </script>
        </body>
      </html>
    `;

    const result = parseReelSource(html);
    expect(result.found).toBe(true);
    expect(result.error).toBeNull();
    expect(result.reelId).toBe('1065177128093176');
    expect(result.primary?.field).toBe('post_context.publish_time');
    expect(result.primary?.rawTimestamp).toBe(1707313751);
    expect(result.primary?.dateVN).toBe('07/02/2024');
    expect(result.primary?.timeVN).toBe('20:49:11');
    expect(result.publishTime?.unixSeconds).toBe(1707313751);
    expect(result.creationTime?.unixSeconds).toBe(1707313757);
    expect(result.creationTime?.timeVN).toBe('20:49:17');
    expect(result.diffSeconds).toBe(6);
    expect(result.diffExplanation).toContain('6 giây');
    expect(result.allTimestamps).toHaveLength(2);
  });

  it('handles empty and too-short inputs', () => {
    const empty = parseReelSource('   \n\t  ');
    expect(empty.found).toBe(false);
    expect(empty.error?.code).toBe('EMPTY');

    const tooShort = parseReelSource('abc 123');
    expect(tooShort.found).toBe(false);
    expect(tooShort.error?.code).toBe('TOO_SHORT');
  });

  it('handles Facebook source with no timestamps without fabricating a date', () => {
    const fbHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Facebook</title>
          <meta property="og:site_name" content="Facebook" />
        </head>
        <body><div id="mount_0_0_ab" data-sjs="true">No reel timestamp here.</div></body>
      </html>
    `;
    const result = parseReelSource(fbHtml);
    expect(result.found).toBe(false);
    expect(result.primary).toBeNull();
    expect(result.isLikelyFacebookSource).toBe(true);
    expect(result.error?.code).toBe('NOT_FOUND');
    expect(result.error?.title).toBe('Không tìm thấy thông tin ngày đăng trong mã nguồn này.');
    expect(result.error?.suggestions).toHaveLength(4);
    expect(result.error?.suggestions[0]).toBe('Hãy chắc chắn bạn đã mở đúng trang Reel.');
  });

  it('handles non-Facebook text with no timestamps', () => {
    const random = 'This is just some random article text from an unrelated website that has no timestamps.';
    const result = parseReelSource(random);
    expect(result.found).toBe(false);
    expect(result.primary).toBeNull();
    expect(result.isLikelyFacebookSource).toBe(false);
    expect(result.error?.code).toBe('NOT_FACEBOOK');
    expect(result.error?.suggestions).toHaveLength(4);
  });

  it('enforces priority order across multiple timestamp fields', () => {
    const json = JSON.stringify({
      uploadDate: '2024-02-01T10:00:00Z',
      datePublished: '2024-02-02T10:00:00Z',
      creation_time: 1707313757,
      publish_time: 1707313755,
      video_publish_time: 1707313759,
      post_context: {
        publish_time: 1707313751,
      },
    });

    const result = parseReelSource(json);
    expect(result.found).toBe(true);
    expect(result.primary?.field).toBe('post_context.publish_time');
    expect(result.primary?.unixSeconds).toBe(1707313751);

    const fields = result.allTimestamps.map((t) => t.field);
    expect(fields[0]).toBe('post_context.publish_time');
    expect(fields[1]).toBe('publish_time');
    expect(fields[2]).toBe('creation_time');
    expect(fields[3]).toBe('datePublished');
    expect(fields.slice(4)).toEqual(['other_unix', 'other_unix']);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('supports millisecond timestamps (13-digit numeric and quoted string)', () => {
    const result1 = parseReelSource('{"publish_time": 1707313751000}');
    expect(result1.found).toBe(true);
    expect(result1.primary?.unit).toBe('milliseconds');
    expect(result1.primary?.rawTimestamp).toBe(1707313751000);
    expect(result1.primary?.unixSeconds).toBe(1707313751);
    expect(result1.primary?.dateTimeVN).toBe('07/02/2024 20:49:11');

    const result2 = parseReelSource('{"creation_time": "1707313757000"}');
    expect(result2.found).toBe(true);
    expect(result2.primary?.unit).toBe('milliseconds');
    expect(result2.primary?.dateTimeVN).toBe('07/02/2024 20:49:17');
  });

  it('supports escaped JSON, double-escaped JSON, HTML entities, and unicode escapes', () => {
    const cases = [
      '{\\"post_context\\":{\\"publish_time\\":1707313751}}',
      '{\\\\\\"post_context\\\\\\":{\\\\\\"publish_time\\\\\\":1707313751}}',
      '{&quot;post_context&quot;:{&quot;publish_time&quot;:1707313751}}',
      '{\\u0022post_context\\u0022:{\\u0022publish_time\\u0022:1707313751}}',
    ];

    for (const sample of cases) {
      const result = parseReelSource(sample);
      expect(result.found).toBe(true);
      expect(result.primary?.field).toBe('post_context.publish_time');
      expect(result.primary?.dateTimeVN).toBe('07/02/2024 20:49:11');
    }
  });

  it('supports ISO-8601 datePublished in JSON-LD script tags', () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "VideoObject",
              "datePublished": "2024-02-07T13:49:11Z"
            }
          </script>
        </head>
      </html>
    `;
    const result = parseReelSource(html);
    expect(result.found).toBe(true);
    expect(result.primary?.field).toBe('datePublished');
    expect(result.primary?.dateTimeVN).toBe('07/02/2024 20:49:11');
    expect(result.primary?.contextHint).toContain('ISO-8601');
  });

  it('supports dotted post_context.publish_time key path without duplicating standalone publish_time', () => {
    const snippet = 'post_context.publish_time: 1707313751, creation_time: 1707313757';
    const result = parseReelSource(snippet);
    expect(result.found).toBe(true);
    expect(result.allTimestamps).toHaveLength(2);
    expect(result.primary?.field).toBe('post_context.publish_time');
    expect(result.diffSeconds).toBe(6);
  });

  it('parses a 5MB synthetic HTML document quickly without hanging', () => {
    const chunk = '<div class="x1lliihq x1plvlek xryxfnj" data-testid="noise">Facebook Reel Content</div>\n';
    const targetSize = 5 * 1024 * 1024;
    const repeatCount = Math.floor(targetSize / chunk.length);
    const bigHtml =
      '<!DOCTYPE html><html><head><meta property="og:site_name" content="Facebook"></head><body>' +
      chunk.repeat(repeatCount) +
      '<script type="application/json" data-sjs>{"reel_id":"1065177128093176","post_context":{"publish_time":1707313751},"creation_time":1707313757}</script>' +
      '</body></html>';

    expect(bigHtml.length).toBeGreaterThan(targetSize);
    const start = performance.now();
    const result = parseReelSource(bigHtml);
    const elapsed = performance.now() - start;

    expect(result.found).toBe(true);
    expect(result.primary?.dateTimeVN).toBe('07/02/2024 20:49:11');
    expect(result.reelId).toBe('1065177128093176');
    expect(result.diffSeconds).toBe(6);
    expect(elapsed).toBeLessThan(2000);
  });
});
