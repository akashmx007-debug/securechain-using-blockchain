import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

// Working out whether each element is hidden is by far the slowest part of a search, and the tests do not need it.
configure({ asyncUtilTimeout: 4000, defaultHidden: true });

// The test browser has no layout, so every element reports the width of a laptop column.
if (typeof window !== "undefined") {
  window.ResizeObserver = class { observe() {} disconnect() {} };
  window.scrollTo = () => {};
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 900 });
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  afterEach(cleanup);
}
