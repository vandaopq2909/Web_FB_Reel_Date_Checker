import type { ParsedTimestampEntry, ReelParseResult } from './types';

export const TIMEZONE_VN = 'Asia/Ho_Chi_Minh';
export const TIMEZONE_LABEL = 'GMT+7 (Việt Nam)';

const vnDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE_VN,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function formatVietnamDateTime(unixMs: number): {
  dateVN: string;
  timeVN: string;
  dateTimeVN: string;
} {
  const parts = vnDateTimeFormatter.formatToParts(new Date(unixMs));
  let day = '01';
  let month = '01';
  let year = '1970';
  let hour = '00';
  let minute = '00';
  let second = '00';

  for (const part of parts) {
    switch (part.type) {
      case 'day':
        day = part.value;
        break;
      case 'month':
        month = part.value;
        break;
      case 'year':
        year = part.value;
        break;
      case 'hour':
        // Defensive guard in case an older ICU implementation emits "24" at midnight.
        hour = part.value === '24' ? '00' : part.value;
        break;
      case 'minute':
        minute = part.value;
        break;
      case 'second':
        second = part.value;
        break;
    }
  }

  const dateVN = `${day}/${month}/${year}`;
  const timeVN = `${hour}:${minute}:${second}`;
  return {
    dateVN,
    timeVN,
    dateTimeVN: `${dateVN} ${timeVN}`,
  };
}

function formatDurationVietnamese(totalSeconds: number): string {
  const abs = Math.abs(Math.floor(totalSeconds));
  if (abs < 60) {
    return `${abs} giây`;
  }
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;

  const chunks: string[] = [];
  if (days > 0) chunks.push(`${days} ngày`);
  if (hours > 0) chunks.push(`${hours} giờ`);
  if (minutes > 0) chunks.push(`${minutes} phút`);
  if (seconds > 0) chunks.push(`${seconds} giây`);
  return chunks.join(' ');
}

export function formatDiffExplanation(
  primary: ParsedTimestampEntry,
  creation: ParsedTimestampEntry,
): { diffSeconds: number; explanation: string } {
  const diffSeconds = Math.abs(creation.unixSeconds - primary.unixSeconds);

  if (diffSeconds === 0) {
    return {
      diffSeconds: 0,
      explanation:
        'Thời gian đăng và thời gian tạo nội dung hoàn toàn trùng khớp. Hệ thống giữ nguyên mốc thời gian gốc từ mã nguồn.',
    };
  }

  const diffText = formatDurationVietnamese(diffSeconds);
  const primaryDisplay = `${primary.timeVN} (${primary.dateVN})`;
  const creationDisplay = `${creation.timeVN} (${creation.dateVN})`;

  if (diffSeconds <= 300) {
    if (creation.unixSeconds > primary.unixSeconds) {
      return {
        diffSeconds,
        explanation: `Chênh lệch ${diffText} giữa ${primary.label} (${primaryDisplay}) và ${creation.label} (${creationDisplay}). Sự chênh lệch nhỏ này có thể do thời điểm Facebook ghi nhận/tạo bản ghi và thời điểm xuất bản video khác nhau vài giây. Hệ thống giữ nguyên mốc thời gian gốc và không tự ý chỉnh sửa.`,
      };
    }

    return {
      diffSeconds,
      explanation: `Chênh lệch ${diffText} giữa ${creation.label} (${creationDisplay}) và ${primary.label} (${primaryDisplay}). Sự chênh lệch nhỏ này có thể do Facebook tạo/tải video lên trước khi xuất bản công khai vài giây. Hệ thống giữ nguyên mốc thời gian gốc và không tự ý chỉnh sửa.`,
    };
  }

  return {
    diffSeconds,
    explanation: `Chênh lệch ${diffText} (${diffSeconds.toLocaleString('vi-VN')} giây) giữa ${primary.label} (${primaryDisplay}) và ${creation.label} (${creationDisplay}). Có thể video đã được tạo/lưu nháp trước đó rồi mới đăng công khai, hoặc hai mốc này thuộc các đối tượng liên quan khác nhau trong mã nguồn. Hệ thống giữ nguyên mốc thời gian gốc để đối chiếu.`,
  };
}

function formatUnitLabel(entry: ParsedTimestampEntry): string {
  if (entry.unit === 'milliseconds') {
    return `${entry.rawTimestamp} (mili giây → ${entry.unixSeconds} giây)`;
  }
  return `${entry.rawTimestamp} (giây)`;
}

export function buildCopyReport(result: ReelParseResult): string {
  if (!result.found || !result.primary) {
    const lines = [
      'KẾT QUẢ KIỂM TRA NGÀY ĐĂNG FACEBOOK REEL',
      '----------------------------------------',
      result.error?.title ?? 'Không tìm thấy thông tin ngày đăng trong mã nguồn này.',
    ];
    if (result.error?.message) {
      lines.push(result.error.message);
    }
    if (result.error?.suggestions.length) {
      lines.push('', 'Gợi ý:');
      for (const suggestion of result.error.suggestions) {
        lines.push(`- ${suggestion}`);
      }
    }
    return lines.join('\n');
  }

  const { primary } = result;
  const lines: string[] = [
    'KẾT QUẢ KIỂM TRA NGÀY ĐĂNG FACEBOOK REEL',
    '----------------------------------------',
    `Ngày đăng: ${primary.dateVN}`,
    `Giờ đăng: ${primary.timeVN}`,
    `Múi giờ: ${TIMEZONE_LABEL}`,
    `Timestamp gốc: ${formatUnitLabel(primary)}`,
    `Trường dữ liệu ưu tiên: ${primary.sourceKey}`,
  ];

  if (result.creationTime) {
    const ct = result.creationTime;
    const sameDay = ct.dateVN === primary.dateVN;
    lines.push(
      `Thời gian tạo nội dung: ${sameDay ? `${ct.timeVN} (${ct.dateVN})` : ct.dateTimeVN}`,
    );
  }

  if (result.reelId) {
    lines.push(`Reel ID: ${result.reelId}`);
  }

  if (result.diffSeconds !== null && result.diffExplanation) {
    lines.push(`Chênh lệch: ${result.diffSeconds} giây — ${result.diffExplanation}`);
  }

  if (result.allTimestamps.length > 1) {
    lines.push('', 'Chi tiết các mốc thời gian tìm thấy:');
    for (const entry of result.allTimestamps) {
      const unitNote = entry.unit === 'milliseconds' ? ' [ms]' : '';
      lines.push(
        `- ${entry.label} (${entry.sourceKey}): ${entry.dateTimeVN} | Unix: ${entry.rawTimestamp}${unitNote}`,
      );
    }
  }

  if (result.warnings.length > 0) {
    lines.push('', 'Lưu ý:');
    for (const warning of result.warnings) {
      lines.push(`- ${warning}`);
    }
  }

  return lines.join('\n');
}
