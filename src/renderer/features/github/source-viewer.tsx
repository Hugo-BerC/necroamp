import { useEffect, useRef, useState } from 'react';
import type { FileContent } from '@shared/github';
import { STRINGS } from '@renderer/app/strings/en';
import { copyText } from './copy-text';
import { formatBytes } from './format';
import { highlightCode, plainLines, type HighlightedLine } from './highlight';
import { detectLanguage } from './language';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.viewer;

/** Bound on rendered lines. Copy still copies the whole file. */
export const MAX_RENDERED_LINES = 20_000;

/** Highlights off the render path. Plain lines show first, so the file is readable at once. */
function useHighlighted(
  text: string,
  fileName: string,
): {
  readonly lines: readonly HighlightedLine[];
  readonly pending: boolean;
  readonly language: string;
} {
  const language = detectLanguage(fileName);
  const [state, setState] = useState<{ key: string; lines: readonly HighlightedLine[] } | null>(
    null,
  );
  const key = `${fileName}\u0000${String(text.length)}\u0000${text.slice(0, 64)}`;
  useEffect(() => {
    let cancelled = false;
    void highlightCode(text, language).then((lines) => {
      if (!cancelled) setState({ key, lines });
    });
    return () => {
      cancelled = true;
    };
  }, [text, language, key]);
  const ready = state !== null && state.key === key;
  return {
    lines: ready ? state.lines : plainLines(text),
    pending: language !== 'text' && !ready,
    language,
  };
}

function CodeLines({ lines }: { readonly lines: readonly HighlightedLine[] }) {
  const shown = lines.length > MAX_RENDERED_LINES ? lines.slice(0, MAX_RENDERED_LINES) : lines;
  return (
    <pre className={styles.code} data-part="necrogit-code">
      <code>
        {shown.map((line, index) => (
          <span
            // Lines have no identity beyond their position. The list never reorders.
            key={index}
            className={styles.codeLine}
            data-line={index + 1}
          >
            {line.map((token, tokenIndex) =>
              token.text === '' ? null : (
                <span key={tokenIndex} data-tok={token.kind ?? undefined}>
                  {token.text}
                </span>
              ),
            )}
          </span>
        ))}
      </code>
    </pre>
  );
}

export interface SourceViewerProps {
  readonly file: FileContent;
}

/** Read-only source view: file name and path, line numbers, copy, safe fallbacks. No editing. */
export function SourceViewer({ file }: SourceViewerProps) {
  const store = useNecrogitStore();
  const text = file.kind === 'text' ? file.text : '';
  const { lines, pending, language } = useHighlighted(text, file.name);
  // The result belongs to one file version, so it resets itself when another file opens.
  const [copyResult, setCopyResult] = useState<{ key: string; ok: boolean } | null>(null);
  const copyKey = `:`;
  const copyState = copyResult?.key === copyKey ? (copyResult.ok ? 'copied' : 'failed') : 'idle';
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollKey = `viewer:${file.path}`;

  useEffect(() => {
    const element = scrollRef.current;
    const saved = store.getState().scroll[scrollKey];
    if (element !== null && saved !== undefined) element.scrollTop = saved;
    return () => {
      if (element !== null) store.getState().saveScroll(scrollKey, element.scrollTop);
    };
  }, [store, scrollKey]);

  const copy = (): void => {
    void copyText(text).then((ok) => {
      setCopyResult({ key: copyKey, ok });
    });
  };

  return (
    <div className={styles.fileView} data-part="necrogit-file">
      <header className={styles.fileHeader}>
        <div className={styles.fileTitle}>
          <h3 data-part="necrogit-file-name">{file.name}</h3>
          <p className={styles.filePath} data-part="necrogit-file-path">
            {file.path}
          </p>
        </div>
        <div className={styles.fileTools}>
          <span className={styles.badge}>{T.readOnly}</span>
          {file.kind === 'text' ? (
            <>
              <span className={styles.badge}>
                {language === 'text' ? T.plainText : T.language(language)}
              </span>
              <span className={styles.badge}>{T.lines(lines.length)}</span>
            </>
          ) : null}
          <span className={styles.badge}>{formatBytes(file.size)}</span>
          {file.kind === 'text' ? (
            <button
              type="button"
              className={styles.button}
              onClick={copy}
              data-part="necrogit-copy"
            >
              {T.copy}
            </button>
          ) : null}
        </div>
      </header>
      <p className={styles.visuallyHidden} role="status">
        {copyState === 'copied'
          ? T.copied
          : copyState === 'failed'
            ? T.copyFailed
            : pending
              ? T.highlighting
              : ''}
      </p>
      {file.kind === 'text' ? (
        <div
          ref={scrollRef}
          className={styles.codeScroll}
          role="region"
          aria-label={T.sourceLabel(file.path)}
          // The region scrolls, so keyboard users must be able to focus it.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <CodeLines lines={lines} />
          {lines.length > MAX_RENDERED_LINES ? (
            <p className={styles.state}>{T.lines(MAX_RENDERED_LINES)}</p>
          ) : null}
        </div>
      ) : (
        <p
          className={styles.state}
          role="status"
          data-part="necrogit-file-note"
          data-kind={file.kind}
        >
          {file.kind === 'binary'
            ? T.binary
            : file.kind === 'tooLarge'
              ? T.tooLarge(formatBytes(file.limit))
              : file.kind === 'symlink'
                ? T.symlink
                : T.submodule}
        </p>
      )}
    </div>
  );
}
