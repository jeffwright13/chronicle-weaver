import { vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

if (typeof localStorage !== 'undefined') {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.OPENAI_API_KEY = 'test-openai-key';
  process.env.CLAUDE_API_KEY = 'test-claude-key';

  localStorage.setItem('CHRONICLE_WEAVER_API_KEY_gemini', 'test-gemini-key');
  localStorage.setItem('CHRONICLE_WEAVER_API_KEY_openai', 'test-openai-key');
  localStorage.setItem('CHRONICLE_WEAVER_API_KEY_claude', 'test-claude-key');

  globalThis.fetch = vi.fn();
}
