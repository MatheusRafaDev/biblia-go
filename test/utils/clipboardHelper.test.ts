import { describe, it, expect, vi, beforeEach } from 'vitest';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';
import { Share } from 'react-native';

describe('copyOrShareText', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns false for empty text', async () => {
    const result = await copyOrShareText('');
    expect(result).toBe(false);
  });

  it('calls navigator.clipboard.writeText when available', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const result = await copyOrShareText('Texto Bíblico');
    expect(result).toBe(true);
    expect(writeTextMock).toHaveBeenCalledWith('Texto Bíblico');
  });

  it('falls back to Share.share when navigator.clipboard fails', async () => {
    const writeTextMock = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    vi.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any);

    const result = await copyOrShareText('Texto com fallback', 'Título');
    expect(result).toBe(true);
    expect(Share.share).toHaveBeenCalledWith({
      message: 'Texto com fallback',
      title: 'Título',
    });
  });
});
