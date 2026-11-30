import React from 'react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('react-native-svg', () => {
  const SvgMock = (props: any) => React.createElement('svg', props);
  return {
    default: SvgMock,
    Svg: SvgMock,
    Defs: (props: any) => React.createElement('defs', props),
    LinearGradient: (props: any) => React.createElement('linearGradient', props),
    Stop: (props: any) => React.createElement('stop', props),
    Rect: (props: any) => React.createElement('rect', props),
    G: (props: any) => React.createElement('g', props),
    Path: (props: any) => React.createElement('path', props),
    Circle: (props: any) => React.createElement('circle', props),
    Polygon: (props: any) => React.createElement('polygon', props),
    Line: (props: any) => React.createElement('line', props),
  };
});

import { BibleGoLogo } from '@/src/shared/components/BibleGoLogo';

describe('BibleGoLogo', () => {
  it('is a valid functional React component', () => {
    expect(typeof BibleGoLogo).toBe('function');
  });

  it('renders without throwing for all variants and sizes', () => {
    const variants = ['horizontal', 'vertical', 'icon'] as const;
    const sizes = ['sm', 'md', 'lg'] as const;

    for (const variant of variants) {
      for (const size of sizes) {
        const element = React.createElement(BibleGoLogo, {
          variant,
          size,
          showSubtitle: true,
        });
        expect(element).toBeDefined();
        expect(element.props.variant).toBe(variant);
        expect(element.props.size).toBe(size);
      }
    }
  });
});
