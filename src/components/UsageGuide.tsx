import { ClipboardCopy, Code2, MousePointerClick } from 'lucide-react';

const STEPS = [
  {
    number: '1',
    icon: Code2,
    title: 'Mở mã nguồn trang',
    description: (
      <>
        Mở Facebook Reel cần kiểm tra và nhấn <kbd>Ctrl</kbd> + <kbd>U</kbd> để
        mở View Source.
      </>
    ),
  },
  {
    number: '2',
    icon: ClipboardCopy,
    title: 'Sao chép toàn bộ',
    description: (
      <>
        Nhấn <kbd>Ctrl</kbd> + <kbd>A</kbd> rồi <kbd>Ctrl</kbd> + <kbd>C</kbd>{' '}
        để sao chép toàn bộ mã nguồn trang.
      </>
    ),
  },
  {
    number: '3',
    icon: MousePointerClick,
    title: 'Dán và kiểm tra',
    description: (
      <>
        Dán vào ô phía trên và nhấn <strong>KIỂM TRA NGÀY ĐĂNG</strong> để xem
        kết quả.
      </>
    ),
  },
];

export function UsageGuide() {
  return (
    <section className="guide-section" aria-labelledby="guide-heading">
      <h2 id="guide-heading" className="guide-heading">
        Hướng dẫn sử dụng nhanh
      </h2>

      <ol className="guide-grid">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <li key={step.number} className="guide-card">
              <div className="guide-card__top">
                <span className="guide-step-badge" aria-hidden="true">
                  {step.number}
                </span>
                <Icon
                  size={18}
                  strokeWidth={2}
                  className="guide-card__icon"
                  aria-hidden="true"
                />
              </div>
              <h3 className="guide-card__title">{step.title}</h3>
              <p className="guide-card__desc">{step.description}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
