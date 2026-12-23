import type { ParsedTimestampEntry, ReelParseResult } from '../lib/types';
import { TIMEZONE_LABEL } from '../lib/dateFormatter';

interface TimestampTableProps {
  result: ReelParseResult;
}

interface TableRowItem {
  key: string;
  fieldTitle: string;
  fieldMeta?: string;
  isPrimary?: boolean;
  valuePrimary: string;
  valueSecondary?: string;
  isMono?: boolean;
}

function formatEntryDateTime(entry: ParsedTimestampEntry): string {
  return `${entry.timeVN} — ${entry.dateVN}`;
}

function formatUnitNote(entry: ParsedTimestampEntry): string {
  if (entry.unit === 'milliseconds') {
    return `Gốc: ${entry.rawTimestamp} (mili giây → ${entry.unixSeconds} giây)`;
  }
  return `Unix: ${entry.unixSeconds} (giây)`;
}

export function TimestampTable({ result }: TimestampTableProps) {
  const { primary, publishTime, creationTime, allTimestamps } = result;
  if (!primary || allTimestamps.length <= 1) return null;

  const rows: TableRowItem[] = [];
  const usedEntries = new Set<string>();

  const entryId = (e: ParsedTimestampEntry) =>
    `${e.field}|${e.unixSeconds}|${e.rawTimestamp}|${e.sourceKey}`;

  if (publishTime) {
    usedEntries.add(entryId(publishTime));
    rows.push({
      key: 'publish-time',
      fieldTitle: 'Publish time',
      fieldMeta: publishTime.sourceKey,
      isPrimary:
        primary.field === publishTime.field &&
        primary.unixSeconds === publishTime.unixSeconds,
      valuePrimary: `${formatEntryDateTime(publishTime)} (${TIMEZONE_LABEL})`,
      valueSecondary: formatUnitNote(publishTime),
    });
  }

  if (creationTime) {
    usedEntries.add(entryId(creationTime));
    rows.push({
      key: 'creation-time',
      fieldTitle: 'Creation time',
      fieldMeta: creationTime.sourceKey,
      isPrimary:
        primary.field === creationTime.field &&
        primary.unixSeconds === creationTime.unixSeconds,
      valuePrimary: `${formatEntryDateTime(creationTime)} (${TIMEZONE_LABEL})`,
      valueSecondary: formatUnitNote(creationTime),
    });
  }

  for (const entry of allTimestamps) {
    const id = entryId(entry);
    if (usedEntries.has(id)) continue;
    usedEntries.add(id);

    rows.push({
      key: id,
      fieldTitle: entry.label || entry.field,
      fieldMeta: entry.sourceKey,
      isPrimary:
        primary.field === entry.field &&
        primary.unixSeconds === entry.unixSeconds,
      valuePrimary: `${formatEntryDateTime(entry)} (${TIMEZONE_LABEL})`,
      valueSecondary: formatUnitNote(entry),
    });
  }

  rows.push({
    key: 'unix-timestamp',
    fieldTitle: 'Unix timestamp',
    fieldMeta:
      primary.unit === 'milliseconds'
        ? 'Giá trị gốc (mili giây)'
        : 'Giá trị gốc (giây)',
    valuePrimary: String(primary.rawTimestamp),
    valueSecondary:
      primary.unit === 'milliseconds'
        ? `Quy đổi sang giây: ${primary.unixSeconds}`
        : `Độ phân giải: 1 giây (${primary.sourceKey})`,
    isMono: true,
  });

  return (
    <div className="detail-section">
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="timestamp-table-caption"
        className="table-wrapper"
      >
        <table className="detail-table">
          <caption id="timestamp-table-caption" className="table-caption">
            Chi tiết các mốc thời gian tìm thấy ({allTimestamps.length} giá trị)
          </caption>
          <thead>
            <tr>
              <th scope="col">Trường dữ liệu</th>
              <th scope="col">Giá trị</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <div className="field-cell">
                    <span className="field-cell__title">
                      {row.fieldTitle}
                      {row.isPrimary && (
                        <span className="primary-chip">Ưu tiên</span>
                      )}
                    </span>
                    {row.fieldMeta && (
                      <code className="field-cell__code">{row.fieldMeta}</code>
                    )}
                  </div>
                </th>
                <td>
                  <div className="value-cell">
                    <span
                      className={`value-cell__main tabular-nums ${
                        row.isMono ? 'font-mono' : ''
                      }`}
                    >
                      {row.valuePrimary}
                    </span>
                    {row.valueSecondary && (
                      <span className="value-cell__sub tabular-nums">
                        {row.valueSecondary}
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
