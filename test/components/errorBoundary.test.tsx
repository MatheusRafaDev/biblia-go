import React from 'react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

import { ErrorBoundary } from '@/src/shared/components/ErrorBoundary';

describe('ErrorBoundary', () => {
  it('instantiates correctly and handles state transitions', () => {
    const boundary = new ErrorBoundary({ children: null });
    expect(boundary.state.hasError).toBe(false);
    expect(boundary.state.error).toBe(null);

    const testError = new Error('Erro de renderização forçado');
    const newState = ErrorBoundary.getDerivedStateFromError(testError);
    expect(newState.hasError).toBe(true);
    expect(newState.error).toBe(testError);
  });
});
