import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const isProduction = mode === 'production';

    // In production builds, API keys from .env must NEVER reach the bundle.
    // They are loaded at runtime from localStorage (user UI input) instead.
    // In dev, plain names (OPENAI_API_KEY, etc.) or VITE_ prefixed names may be
    // used for convenience; both are normalized to the plain names below.
    const appEnv = isProduction
      ? {
          OPENAI_API_KEY: '',
          GEMINI_API_KEY: '',
          CLAUDE_API_KEY: '',
          ANTHROPIC_API_KEY: ''
        }
      : {
          OPENAI_API_KEY: env.OPENAI_API_KEY || env.VITE_OPENAI_API_KEY || '',
          GEMINI_API_KEY: env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '',
          CLAUDE_API_KEY: env.CLAUDE_API_KEY || env.VITE_CLAUDE_API_KEY || env.ANTHROPIC_API_KEY || env.VITE_ANTHROPIC_API_KEY || '',
          ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY || env.VITE_ANTHROPIC_API_KEY || ''
        };

    return {
      base: isProduction ? '/chronicle-weaver/' : '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        '__APP_ENV__': JSON.stringify(appEnv),
        '__APP_VERSION__': JSON.stringify(pkg.version),
        'process.env.API_KEY': JSON.stringify(''),
        'process.env.GEMINI_API_KEY': JSON.stringify(''),
        'process.env.OPENAI_API_KEY': JSON.stringify(''),
        'process.env.CLAUDE_API_KEY': JSON.stringify(''),
        'process.env.ANTHROPIC_API_KEY': JSON.stringify('')
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
