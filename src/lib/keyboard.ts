import type { KeyboardEvent } from "react";

// For single-line inputs (text, date, number, search): Enter triggers the
// step's primary "continue" action, matching how a normal <form> submits.
export function onEnterAdvance<T extends HTMLElement>(handler: () => void) {
  return (e: KeyboardEvent<T>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handler();
    }
  };
}

// For a textarea used as a single quick-input rather than true multi-line
// prose (e.g. the "describe your situation" box): Enter submits, Shift+Enter
// inserts a newline — the common chat-input pattern. Plain multi-line
// fields like the application's address textarea should NOT use this; Enter
// there should just insert a newline as usual.
export function onEnterSubmitTextarea(handler: () => void) {
  return (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handler();
    }
  };
}
