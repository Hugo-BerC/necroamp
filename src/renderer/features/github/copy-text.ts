/**
 * Copies text to the clipboard. Uses the async Clipboard API and falls back to a hidden textarea
 * and `execCommand('copy')` when the API is missing or refuses. Resolves `false` on failure and
 * never throws. Must run inside a user gesture.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea fallback.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.tabIndex = -1;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    const previous = document.activeElement;
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    if (previous instanceof HTMLElement) previous.focus();
    return done;
  } catch {
    return false;
  }
}
