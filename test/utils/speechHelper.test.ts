import { describe, it, expect, afterEach, vi } from 'vitest';
import { setSpeechEngine, speakText, stopSpeaking } from '@/src/shared/utils/speechHelper';

describe('speechHelper', () => {
  afterEach(() => {
    setSpeechEngine(null);
  });

  it('delega speakText e stopSpeaking para a engine ativa com idioma pt-BR e callbacks', async () => {
    const speak = vi.fn(async (_text, options) => {
      options?.onStart?.();
      options?.onDone?.();
    });
    const stop = vi.fn(async () => {});

    setSpeechEngine({ speak, stop });

    const onStart = vi.fn();
    const onDone = vi.fn();

    await speakText('O Senhor é o meu pastor.', { language: 'pt-BR', rate: 1.25, onStart, onDone });
    expect(speak).toHaveBeenCalledWith(
      'O Senhor é o meu pastor.',
      expect.objectContaining({ language: 'pt-BR', rate: 1.25 })
    );
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);

    await stopSpeaking();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
