import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Hash,
  Info,
  XCircle,
} from 'lucide-react';
import { buildCopyReport, TIMEZONE_LABEL } from '../lib/dateFormatter';
import type { ReelParseResult } from '../lib/types';
import { CopyActionButton } from './CopyActionButton';
import { TimestampTable } from './TimestampTable';

interface ResultCardProps {
  result: ReelParseResult;
  isSample: boolean;
}

export function ResultCard({ result, isSample }: ResultCardProps) {
  if (!result.found || !result.primary) {
    const error = result.error;
    if (!error) return null;

    return (
      <section
        className="card result-card result-card--error animate-reveal"
        aria-labelledby="result-error-heading"
      >
        <div className="result-header result-header--error">
          <span className="status-badge status-badge--error">
            <XCircle size={16} strokeWidth={2.3} aria-hidden="true" />
            <span>KHÔNG TÌM THẤY DỮ LIỆU</span>
          </span>
        </div>

        <h2 id="result-error-heading" className="error-title">
          {error.title}
        </h2>
        <p className="error-message">{error.message}</p>

        {error.suggestions.length > 0 && (
          <div className="error-suggestions">
            <p className="error-suggestions__heading">Gợi ý khắc phục:</p>
            <ul className="error-suggestions__list">
              {error.suggestions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  const { primary, creationTime, reelId, diffExplanation, warnings } = result;
  const copyReport = buildCopyReport(result);
  const showCreationDate =
    creationTime !== null && creationTime.dateVN !== primary.dateVN;

  return (
    <section
      className="card result-card result-card--success animate-reveal"
      aria-labelledby="result-success-heading"
    >
      <div className="result-header">
        <div className="result-header__badges">
          <h2 id="result-success-heading" className="status-badge status-badge--success">
            <CheckCircle2 size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>ĐÃ TÌM THẤY THÔNG TIN REEL</span>
          </h2>
          {isSample && (
            <span className="sample-badge">Kết quả từ dữ liệu mẫu</span>
          )}
        </div>

        <span className="parse-timing tabular-nums" title="Thời gian phân tích trên trình duyệt">
          {result.durationMs < 1 ? '< 1 ms' : `${Math.round(result.durationMs)} ms`}
        </span>
      </div>

      {/* Primary date / time / timezone readout */}
      <div className="hero-readout">
        <div className="hero-readout__item">
          <span className="hero-readout__label">
            <Calendar size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Ngày đăng</span>
          </span>
          <span className="hero-readout__value tabular-nums">
            {primary.dateVN}
          </span>
        </div>

        <div className="hero-readout__divider" aria-hidden="true" />

        <div className="hero-readout__item">
          <span className="hero-readout__label">
            <Clock size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Giờ đăng</span>
          </span>
          <span className="hero-readout__value tabular-nums">
            {primary.timeVN}
          </span>
        </div>

        <div className="hero-readout__divider" aria-hidden="true" />

        <div className="hero-readout__item hero-readout__item--tz">
          <span className="hero-readout__label">
            <Globe size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Múi giờ</span>
          </span>
          <span className="hero-readout__value hero-readout__value--tz">
            {TIMEZONE_LABEL}
          </span>
        </div>
      </div>

      {/* Secondary metadata grid */}
      <dl className="meta-grid">
        <div className="meta-item">
          <dt className="meta-item__label">Timestamp gốc</dt>
          <dd className="meta-item__value">
            <span className="font-mono tabular-nums">{primary.rawTimestamp}</span>
            {primary.unit === 'milliseconds' ? (
              <span className="meta-item__note tabular-nums">
                Mili giây (quy đổi: {primary.unixSeconds} giây)
              </span>
            ) : (
              <span className="meta-item__note">
                Nguồn: <code>{primary.sourceKey}</code> (giây)
              </span>
            )}
          </dd>
        </div>

        {creationTime && (
          <div className="meta-item">
            <dt className="meta-item__label">Thời gian tạo nội dung</dt>
            <dd className="meta-item__value">
              <span className="tabular-nums">
                {creationTime.timeVN}{' '}
                <span className="meta-item__date-inline">
                  ({creationTime.dateVN})
                </span>
              </span>
              <span className="meta-item__note tabular-nums">
                {showCreationDate
                  ? 'Khác ngày với thời điểm đăng'
                  : `Unix: ${creationTime.unixSeconds}`}
              </span>
            </dd>
          </div>
        )}

        {reelId && (
          <div className="meta-item meta-item--reel-id">
            <dt className="meta-item__label">
              <Hash size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Reel ID</span>
            </dt>
            <dd className="meta-item__value meta-item__value--row">
              <span className="font-mono tabular-nums reel-id-text">
                {reelId}
              </span>
              <CopyActionButton
                text={reelId}
                label="Chép ID"
                copiedLabel="Đã chép ID"
                ariaLabel={`Sao chép Reel ID ${reelId}`}
                variant="compact"
              />
            </dd>
          </div>
        )}
      </dl>

      {/* Diff explanation callout */}
      {diffExplanation && (
        <div className="callout callout--info" role="note">
          <Info size={18} strokeWidth={2.1} aria-hidden="true" className="callout__icon" />
          <p className="callout__text">{diffExplanation}</p>
        </div>
      )}

      {/* Non-fatal warnings */}
      {warnings.length > 0 && (
        <div className="callout callout--warning" role="note">
          <AlertTriangle
            size={18}
            strokeWidth={2.1}
            aria-hidden="true"
            className="callout__icon"
          />
          <ul className="callout__list">
            {warnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Detailed multi-timestamp table */}
      <TimestampTable result={result} />

      {/* Copy action bar */}
      <div className="result-actions">
        <CopyActionButton
          text={copyReport}
          label="SAO CHÉP KẾT QUẢ"
          copiedLabel="ĐÃ SAO CHÉP!"
          failedLabel="KHÔNG SAO CHÉP ĐƯỢC"
          variant="primary"
        />
      </div>
    </section>
  );
}
