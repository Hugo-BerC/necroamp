import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import styles from './window-menubar.module.css';

export type MenuEntry =
  | {
      readonly kind: 'item';
      readonly id: string;
      readonly label: string;
      readonly disabled?: boolean;
      readonly onSelect: () => void;
    }
  | {
      readonly kind: 'radio';
      readonly id: string;
      readonly label: string;
      readonly checked: boolean;
      readonly disabled?: boolean;
      readonly onSelect: () => void;
    }
  | { readonly kind: 'separator'; readonly id: string }
  | { readonly kind: 'label'; readonly id: string; readonly label: string };

export interface MenuDef {
  readonly id: string;
  readonly label: string;
  readonly entries: readonly MenuEntry[];
}

export interface WindowMenubarProps {
  readonly label: string;
  readonly menus: readonly MenuDef[];
}

type Selectable = Extract<MenuEntry, { kind: 'item' | 'radio' }>;

function selectable(entries: readonly MenuEntry[]): readonly Selectable[] {
  return entries.filter(
    (entry): entry is Selectable => entry.kind === 'item' || entry.kind === 'radio',
  );
}

/** Index after a key press inside a list of `count` items, or `null` for other keys. */
export function menuIndexForKey(key: string, current: number, count: number): number | null {
  if (count === 0) {
    return null;
  }
  switch (key) {
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowUp':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/**
 * In-app menu bar for the frameless window (Windows and Linux). WAI-ARIA menubar pattern: Left and
 * Right move between menus, Down, Enter or Space open one, Up and Down move inside, Enter or Space
 * activate, Escape closes and returns focus to the menu button. Each item runs the same action as
 * the matching native menu item.
 */
export function WindowMenubar({ label, menus }: WindowMenubarProps) {
  const baseId = useId();
  const [open, setOpen] = useState<number | null>(null);
  const [item, setItem] = useState(0);
  const [focusMenu, setFocusMenu] = useState(0);
  const menuButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open !== null) {
      itemRefs.current[item]?.focus();
    }
  }, [open, item]);

  // Close when focus or a click leaves the bar.
  useEffect(() => {
    if (open === null) {
      return;
    }
    const onPointer = (event: PointerEvent): void => {
      if (barRef.current !== null && !barRef.current.contains(event.target as Node)) {
        setOpen(null);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const openMenu = (index: number, at: 'first' | 'last' = 'first'): void => {
    const count = selectable(menus[index]?.entries ?? []).length;
    setFocusMenu(index);
    setItem(at === 'first' ? 0 : Math.max(0, count - 1));
    setOpen(index);
  };

  const close = (focusButton: boolean): void => {
    const index = open;
    setOpen(null);
    if (focusButton && index !== null) {
      menuButtons.current[index]?.focus();
    }
  };

  const moveMenu = (from: number, direction: 1 | -1, keepOpen: boolean): void => {
    const next = (from + direction + menus.length) % menus.length;
    setFocusMenu(next);
    if (keepOpen) {
      openMenu(next);
    } else {
      menuButtons.current[next]?.focus();
    }
  };

  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        moveMenu(index, 1, open !== null);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        moveMenu(index, -1, open !== null);
        break;
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        event.preventDefault();
        openMenu(index);
        break;
      case 'ArrowUp':
        event.preventDefault();
        openMenu(index, 'last');
        break;
      case 'Escape':
        if (open !== null) {
          event.preventDefault();
          close(true);
        }
        break;
    }
  };

  const onItemKey = (
    event: KeyboardEvent<HTMLElement>,
    menuIndex: number,
    entry: Selectable,
  ): void => {
    const count = selectable(menus[menuIndex]?.entries ?? []).length;
    const next = menuIndexForKey(event.key, item, count);
    if (next !== null) {
      event.preventDefault();
      setItem(next);
      return;
    }
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close(true);
        break;
      case 'ArrowRight':
        event.preventDefault();
        moveMenu(menuIndex, 1, true);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        moveMenu(menuIndex, -1, true);
        break;
      case 'Tab':
        setOpen(null);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        activate(entry);
        break;
    }
  };

  const activate = (entry: Selectable): void => {
    if (entry.disabled === true) {
      return;
    }
    close(true);
    entry.onSelect();
  };

  return (
    <div
      ref={barRef}
      className={styles.menubar}
      role="menubar"
      aria-label={label}
      data-part="menubar"
    >
      {menus.map((menu, menuIndex) => {
        const buttonId = `${baseId}-${menu.id}`;
        const listId = `${buttonId}-menu`;
        const isOpen = open === menuIndex;
        let position = -1;
        return (
          <div key={menu.id} className={styles.top}>
            <button
              ref={(element) => {
                menuButtons.current[menuIndex] = element;
              }}
              id={buttonId}
              type="button"
              role="menuitem"
              className={styles.button}
              aria-haspopup="menu"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listId : undefined}
              tabIndex={menuIndex === focusMenu ? 0 : -1}
              data-part={`menu-${menu.id}`}
              onClick={() => {
                if (isOpen) {
                  close(false);
                } else {
                  openMenu(menuIndex);
                }
              }}
              onKeyDown={(event) => {
                onButtonKey(event, menuIndex);
              }}
            >
              {menu.label}
            </button>
            {isOpen ? (
              <div id={listId} className={styles.menu} role="menu" aria-labelledby={buttonId}>
                {menu.entries.map((entry) => {
                  if (entry.kind === 'separator') {
                    return <div key={entry.id} role="separator" className={styles.separator} />;
                  }
                  if (entry.kind === 'label') {
                    return (
                      <div key={entry.id} className={styles.groupLabel} aria-hidden="true">
                        {entry.label}
                      </div>
                    );
                  }
                  position += 1;
                  const index = position;
                  return (
                    <div
                      key={entry.id}
                      ref={(element) => {
                        itemRefs.current[index] = element;
                      }}
                      role={entry.kind === 'radio' ? 'menuitemradio' : 'menuitem'}
                      className={styles.item}
                      tabIndex={index === item ? 0 : -1}
                      aria-checked={entry.kind === 'radio' ? entry.checked : undefined}
                      aria-disabled={entry.disabled === true ? true : undefined}
                      data-part={`menu-item-${entry.id}`}
                      onClick={() => {
                        activate(entry);
                      }}
                      onKeyDown={(event) => {
                        onItemKey(event, menuIndex, entry);
                      }}
                    >
                      <span className={styles.check} aria-hidden="true">
                        {entry.kind === 'radio' && entry.checked ? '●' : ''}
                      </span>
                      {entry.label}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
