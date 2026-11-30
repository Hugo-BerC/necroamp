import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { formatTimestamp } from './format';
import { useNecrogitStore, useNow } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.notice;
const LOW_REMAINING = 5;

/**
 * Connection notices: offline, rate limit, expired authorization and refused links. Polite live
 * region, so a change is announced without moving focus.
 */
export function NoticeBar() {
  const store = useNecrogitStore();
  const online = useStore(store, (s) => s.online);
  const rateLimit = useStore(store, (s) => s.rateLimit);
  const auth = useStore(store, (s) => s.auth);
  const linkNotice = useStore(store, (s) => s.linkNotice);
  const now = useNow(true, 15_000);

  const messages: {
    readonly key: string;
    readonly tone: 'warning' | 'danger';
    readonly text: string;
  }[] = [];
  if (!online) messages.push({ key: 'offline', tone: 'warning', text: T.offline });

  const reset = (at: number): string => formatTimestamp(new Date(at).toISOString(), '').slice(11);
  if (rateLimit.retryAt !== null && rateLimit.retryAt > now) {
    messages.push({ key: 'rate', tone: 'danger', text: T.rateLimited(reset(rateLimit.retryAt)) });
  } else if (rateLimit.core !== null && rateLimit.core.resetAt > now) {
    if (rateLimit.core.remaining === 0) {
      messages.push({
        key: 'rate',
        tone: 'danger',
        text: T.rateLimited(reset(rateLimit.core.resetAt)),
      });
    } else if (rateLimit.core.remaining <= LOW_REMAINING) {
      messages.push({
        key: 'rate-low',
        tone: 'warning',
        text: T.rateLow(rateLimit.core.remaining),
      });
    }
  }
  if (auth?.status === 'expired')
    messages.push({ key: 'expired', tone: 'warning', text: T.expired });
  if (linkNotice !== null) {
    messages.push({
      key: 'link',
      tone: 'warning',
      text: linkNotice === 'refused' ? T.linkRefused : T.linkFailed,
    });
  }

  return (
    <div className={styles.notices} role="status" data-part="necrogit-notices">
      {messages.map((message) => (
        <p
          key={message.key}
          className={styles.notice}
          data-tone={message.tone}
          data-notice={message.key}
        >
          <span>{message.text}</span>
          {message.key === 'link' ? (
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                store.getState().dismissLinkNotice();
              }}
            >
              {T.dismiss}
            </button>
          ) : null}
        </p>
      ))}
    </div>
  );
}
