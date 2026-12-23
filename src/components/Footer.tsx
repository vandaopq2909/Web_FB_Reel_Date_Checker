import { DatabaseZap, Lock, UserX } from 'lucide-react';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="footer-trust">
          <span className="footer-trust__item">
            <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Không gửi mã nguồn lên server</span>
          </span>
          <span className="footer-trust__item">
            <UserX size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Không cần đăng nhập Facebook</span>
          </span>
          <span className="footer-trust__item">
            <DatabaseZap size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Không lưu trữ dữ liệu</span>
          </span>
        </div>

        <p className="footer-copy">
          Facebook Reel Date Checker — Mọi thao tác phân tích đều chạy cục bộ
          trên trình duyệt của bạn.
        </p>
      </div>
    </footer>
  );
}
