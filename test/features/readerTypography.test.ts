import { describe, it, expect, beforeEach } from 'vitest';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';

describe('useReaderStore typography and settings', () => {
  beforeEach(() => {
    useReaderStore.setState({
      fontFamilyPreference: 'serif',
      fontSize: 18,
    });
  });

  it('initializes with serif typography by default', () => {
    const pref = useReaderStore.getState().fontFamilyPreference;
    expect(pref).toBe('serif');
  });

  it('allows switching to sans-serif modern typography and back', () => {
    useReaderStore.getState().setFontFamilyPreference('sans');
    expect(useReaderStore.getState().fontFamilyPreference).toBe('sans');

    useReaderStore.getState().setFontFamilyPreference('serif');
    expect(useReaderStore.getState().fontFamilyPreference).toBe('serif');
  });

  it('allows adjusting font size', () => {
    useReaderStore.getState().setFontSize(22);
    expect(useReaderStore.getState().fontSize).toBe(22);
  });
});
