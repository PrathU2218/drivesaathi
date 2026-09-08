import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Vitest doesn't run with `globals: true` here, so Testing Library's
// auto-cleanup (which looks for a global afterEach) never registers itself.
// Without this, each component test's render() stacks on top of the last
// one instead of replacing it, causing spurious "multiple elements found"
// failures in any file with more than one test.
afterEach(() => {
  cleanup();
});
