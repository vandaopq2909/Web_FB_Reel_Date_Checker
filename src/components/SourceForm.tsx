import { useMemo } from 'react';
import { Loader2, Search, Sparkles, Trash2 } from 'lucide-react';
import { formatSourceSize } from '../utils/clipboard';

interface SourceFormProps {
  source: string;
  isSample: boolean;
  isLoading: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onSourceChange: (value: string) => void;
  onLoadSample: () => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function SourceForm({
  source,
  isSample,
  isLoading,
  textareaRef,
  onSourceChange,
  onLoadSample,
  onSubmit,
  onClear,
}: SourceFormProps) {
  const hasContent = source.trim().length > 0;
  const sizeLabel = useMemo(() => formatSourceSize(source), [source]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasContent || isLoading) return;
    onSubmit();
  };

  return (
    <section className="card form-card" aria-labelledby="form-section-heading">
      <h2 id="form-section-heading" className="visually-hidden">
        Biểu mẫu nhập mã nguồn Facebook Reel
      </h2>

      <form onSubmit={handleFormSubmit} noValidate>
        <div className="form-header">
          <div className="form-label-group">
            <label htmlFor="reel-source" className="form-label">
              Mã nguồn HTML Facebook Reel
            </label>
            {isSample && (
              <span className="sample-badge" title="Dữ liệu minh họa để kiểm tra nhanh">
                Dữ liệu mẫu
              </span>
            )}
          </div>

          <div className="form-meta">
            {source.length > 0 && (
              <span
                className="size-counter tabular-nums"
                aria-label={`Kích thước nội dung ${sizeLabel}`}
              >
                {sizeLabel}
              </span>
            )}
            <button
              type="button"
              className="sample-btn"
              onClick={onLoadSample}
              disabled={isLoading}
            >
              <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Thử dữ liệu mẫu</span>
            </button>
          </div>
        </div>

        <textarea
          ref={textareaRef}
          id="reel-source"
          name="reel-source"
          className="source-textarea"
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          placeholder="Dán toàn bộ mã nguồn Facebook Reel vào đây..."
          aria-describedby="reel-source-hint"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          rows={9}
        />

        <p id="reel-source-hint" className="form-hint">
          Mẹo: Mở trang Reel → nhấn <kbd>Ctrl</kbd> + <kbd>U</kbd> →{' '}
          <kbd>Ctrl</kbd> + <kbd>A</kbd> → <kbd>Ctrl</kbd> + <kbd>C</kbd> rồi dán
          vào ô trên. Hỗ trợ cả mã nguồn lớn (10–30 MB) không làm treo trang.
        </p>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!hasContent || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2
                  size={18}
                  strokeWidth={2.4}
                  className="icon-spin"
                  aria-hidden="true"
                />
                <span>Đang phân tích...</span>
              </>
            ) : (
              <>
                <Search size={18} strokeWidth={2.3} aria-hidden="true" />
                <span>KIỂM TRA NGÀY ĐĂNG</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn--secondary"
            onClick={onClear}
            disabled={source.length === 0 && !isLoading}
          >
            <Trash2 size={17} strokeWidth={2.1} aria-hidden="true" />
            <span>XÓA NỘI DUNG</span>
          </button>
        </div>
      </form>
    </section>
  );
}
