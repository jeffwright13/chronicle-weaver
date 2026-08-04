import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateImage } from '../aiService.ts';
import { AIProvider } from '../types.ts';
import { EIGHTIES_VHS_STYLE } from '../prompts.ts';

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
    it('should use the gpt-image-1 model by default', async () => {
      const b64 = 'dGVzdA==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);

      expect(requestBody.model).toBe('gpt-image-1');
      expect(requestBody.size).toBe('1024x1024');
      expect(requestBody.output_format).toBe('png');
      expect(requestBody.n).toBe(1);
    });

    it('should use low quality for fast mode', async () => {
      const b64 = 'ZmFzdA==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'fast');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.quality).toBe('low');
    });

    it('should use medium quality for standard mode', async () => {
      const b64 = 'c3RhbmRhcmQ=';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A knight in armor', 'fantasy', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.quality).toBe('medium');
    });

    it('should map known genres to dedicated style prompts', async () => {
      const b64 = 'Y3liZXJwdW5r';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A rainy street', 'Cyberpunk', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.prompt).toContain('neon-lit cyberpunk cityscape');
      expect(requestBody.prompt).toContain('A rainy street');
    });

    it('should map 80s Sci-Fi Horror to the VHS style prompt', async () => {
      const b64 = 'ODA=';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A haunted arcade', '80s Sci-Fi Horror', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.prompt).toContain(EIGHTIES_VHS_STYLE);
      expect(requestBody.prompt).toContain('A haunted arcade');
    });

    it('should fall back to a cinematic style prompt for unknown genres', async () => {
      const b64 = 'dW5rbm93bg==';
      const mockResponse = createMockResponse({
        data: [{ b64_json: b64 }],
      });
      mockFetch.mockResolvedValue(mockResponse);

      await generateImage('A strange scene', 'Weird West', AIProvider.OPENAI, 'standard');

      const callArgs = mockFetch.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body as string);
      expect(requestBody.prompt).toContain('Cinematic Weird West illustration');
      expect(requestBody.prompt).toContain('A strange scene');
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
