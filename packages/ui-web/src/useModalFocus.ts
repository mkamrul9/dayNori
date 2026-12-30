'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const TEXT_FIELD =
  'textarea:not([disabled]), input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="date"]):not([type="time"]):not([type="file"])';

/**
 * Keyboard rules for a form that draws its own window, the same as `Dialog` has built in: Tab stays
 * inside, and focus goes back to the opener afterwards. Put the returned ref and `tabIndex={-1}` on the
 * element with `role="dialog"`. Pass `onClose` to close on Escape, unless the form already does.
 *
 * A new form starts in its first text field, ready to type. A filled one does not, so that opening an
 * item to read it does not bring up the keyboard on a phone.
 */
export function useModalFocus(isOpen: boolean, onClose?: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    let opener: HTMLElement | null = null;

    // The menu that opened this form gives focus back to its own opener as it closes. Go after it.
    const timer = setTimeout(() => {
      opener = document.activeElement as HTMLElement | null;
      if (!ref.current || ref.current.contains(opener)) return;
      ref.current.style.outline = 'none'; // The whole window; a ring around it would say nothing.
      const field = ref.current.querySelector<HTMLInputElement | HTMLTextAreaElement>(TEXT_FIELD);
      (field && !field.value ? field : ref.current).focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      // Fields inside closed details have no boxes and cannot take focus.
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0
      );
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !ref.current.contains(active) || active === ref.current;
      if (e.shiftKey ? outside || active === first : outside || active === last) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  return ref;
}
