import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// jsdom does not implement scrolling; onboarding resets scroll on step change.
if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
}
