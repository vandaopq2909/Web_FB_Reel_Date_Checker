/**
 * Synchronous last-resort copy fallback for non-secure contexts or denied
 * clipboard permissions. Preserves the caller's focus position.
 */
function legacyCopy(text: string): boolean {
  const previousFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.setAttribute('aria-hidden', 'true');
  field.style.cssText =
    'position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none;width:1px;height:1px;';

  document.body.append(field);
  field.select();
  field.setSelectionRange(0, text.length);

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return legacyCopy(text);
    }
  }

  return legacyCopy(text);
}

/**
 * Formats input length in O(1) time without allocating a UTF-8 buffer,
 * so multi-megabyte HTML pastes never stall keystroke rendering.
 */
export function formatSourceSize(text: string): string {
  const len = text.length;
  if (len === 0) return '0 ký tự';

  if (len < 1024) {
    return `${len.toLocaleString('vi-VN')} ký tự`;
  }

  if (len < 1024 * 1024) {
    const kb = (len / 1024).toFixed(1).replace('.', ',');
    return `${kb} KB`;
  }

  const mb = (len / (1024 * 1024)).toFixed(2).replace('.', ',');
  return `${mb} MB`;
}
