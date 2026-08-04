import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateImage } from '../aiService.ts';
import { AIProvider } from '../types.ts';

const mockFetch = vi.fn();
global.fetch = mockFetch;

const createMockResponse = (data: any) => ({
  ok: true,
  json: vi.fn().mockResolvedValue(data),
});

describe('Image Quality Settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('OpenAI Image Generation', () => {
    it('should use the gpt-image-1 model with medium quality by default', async () => {
      const b64 = 'dGVzdA==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      const result = await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'standard');

      expect(result.data).toBe('data:image/png;base64,dGVzdA==');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.model).toBe('gpt-image-1');
      expect(requestBody.size).toBe('1024x1024');
      expect(requestBody.quality).toBe('medium');
      expect(requestBody.output_format).toBe('png');
      expect(requestBody.n).toBe(1);
    });

    it('should use low quality for fast mode', async () => {
      const b64 = 'ZmFzdA==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      const result = await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'fast');

      expect(result.data).toBe('data:image/png;base64,ZmFzdA==');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.quality).toBe('low');
      expect(requestBody.model).toBe('gpt-image-1');
    });

    it('should use simplified prompts for fast mode', async () => {
      const b64 = 'ZmFzdA==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'fast');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);

      expect(requestBody.prompt).toBe('Simple fantasy style: A knight in armor. Minimal detail, flat colors.');
    });

    it('should use detailed prompts for standard mode', async () => {
      const b64 = 'c3RhbmRhcmQ=';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);

      expect(requestBody.prompt).toBe('Art Style: fantasy. Scene: A knight in armor. Cinematic lighting, evocative mood.');
    });
  });

  describe('Text-Only Mode', () => {
    it('should handle image generation requests correctly', async () => {
      const b64 = 'aW1hZ2U=';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      const result = await generateImage('A scene', 'fantasy', AIProvider.OPENAI, 'standard');

      expect(result.data).toBe('data:image/png;base64,aW1hZ2U=');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });
});
