import { useEffect, useRef, useState } from 'react';
import { Check, Copy, AlertCircle } from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';

type CopyStatus = 'idle' | 'copied' | 'failed';

let lastAnnouncedCopyMessage = '';

interface CopyActionButtonProps {
  text: string;
  label: string;
  copiedLabel?: string;
  failedLabel?: string;
  ariaLabel?: string;
  variant?: 'primary' | 'compact';
  className?: string;
}

/**
 * Accessible copy button with separate sibling status live region,
 * non-disabling feedback state, timer reset on rapid clicks, and
 * VoiceOver duplicate-announcement prevention.
 */
export function CopyActionButton({
  text,
  label,
  copiedLabel = 'ĐÃ SAO CHÉP!',
  failedLabel = 'SAO CHÉP LỖI',
  ariaLabel,
  variant = 'primary',
  className = '',
}: CopyActionButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const [announcement, setAnnouncement] = useState('');
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!text) return;

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);

    const ok = await copyTextToClipboard(text);
    const nextStatus: CopyStatus = ok ? 'copied' : 'failed';
    let message = ok ? copiedLabel : failedLabel;

    if (message === lastAnnouncedCopyMessage) {
      message += '\u00A0';
    }
    lastAnnouncedCopyMessage = message;

    setStatus(nextStatus);
    setAnnouncement('');
    rafRef.current = window.requestAnimationFrame(() => {
      setAnnouncement(message);
    });

    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      setAnnouncement('');
      timerRef.current = null;
    }, 2200);
  };

  const isCopied = status === 'copied';
  const isFailed = status === 'failed';
  const iconSize = variant === 'compact' ? 14 : 17;

  return (
    <span className={`copy-control copy-control--${variant} ${className}`}>
      <button
        type="button"
        onClick={handleCopy}
        className={`copy-btn copy-btn--${variant}`}
        data-copied={isCopied ? '' : undefined}
        data-failed={isFailed ? '' : undefined}
        aria-label={ariaLabel}
      >
        {isCopied ? (
          <Check size={iconSize} strokeWidth={2.4} aria-hidden="true" />
        ) : isFailed ? (
          <AlertCircle size={iconSize} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <Copy size={iconSize} strokeWidth={2.1} aria-hidden="true" />
        )}
        <span>
          {variant === 'compact'
            ? isCopied
              ? 'Đã chép'
              : isFailed
                ? 'Lỗi'
                : label
            : isCopied
              ? copiedLabel
              : isFailed
                ? failedLabel
                : label}
        </span>
      </button>
      <span
        className="visually-hidden"
        role="status"
        aria-live="polite"
      >
        {announcement}
      </span>
    </span>
  );
}
