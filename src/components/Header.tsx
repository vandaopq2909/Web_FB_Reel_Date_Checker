import { CalendarClock, ShieldCheck } from 'lucide-react';

export function Header() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a href="#top" className="brand" aria-label="Facebook Reel Date Checker">
          <span className="brand__icon" aria-hidden="true">
            <CalendarClock size={20} strokeWidth={2.2} />
          </span>
          <span className="brand__text">Facebook Reel Date Checker</span>
        </a>

        <div className="privacy-pill" aria-label="Xử lý hoàn toàn trên trình duyệt">
          <ShieldCheck size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>Xử lý 100% trên trình duyệt</span>
        </div>
      </div>
    </header>
  );
}
