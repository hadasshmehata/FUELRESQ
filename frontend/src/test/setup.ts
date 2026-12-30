import '@testing-library/jest-dom/vitest';

// Polyfill IntersectionObserver for Framer Motion whileInView in jsdom
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});
