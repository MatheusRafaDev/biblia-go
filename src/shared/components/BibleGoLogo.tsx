import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  G,
  Path,
  Circle,
  Polygon,
  Line,
} from 'react-native-svg';
import { useAppTheme } from '@/src/shared/hooks/useTheme';

export type LogoVariant = 'horizontal' | 'vertical' | 'icon';
export type LogoSize = 'sm' | 'md' | 'lg';

export interface BibleGoLogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  showSubtitle?: boolean;
}

export function BibleGoLogo({
  variant = 'horizontal',
  size = 'md',
  showSubtitle = true,
}: BibleGoLogoProps) {
  const theme = useAppTheme();

  // Dimensions based on size
  const iconDimensions = {
    sm: 32,
    md: 44,
    lg: 68,
  }[size];

  const titleFontSize = {
    sm: 18,
    md: 24,
    lg: 34,
  }[size];

  const subtitleFontSize = {
    sm: 9,
    md: 11,
    lg: 13,
  }[size];

  const renderIconSvg = () => (
    <Svg
      width={iconDimensions}
      height={iconDimensions}
      viewBox="0 0 160 160"
      style={{ overflow: 'hidden' }}
    >
      <Defs>
        {/* Royal Blue Gradient for Icon Container */}
        <LinearGradient id="logoBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#3B82F6" />
          <Stop offset="100%" stopColor="#1D4ED8" />
        </LinearGradient>

        {/* Sacred Gold Gradient */}
        <LinearGradient id="logoGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FDE68A" />
          <Stop offset="60%" stopColor="#F59E0B" />
          <Stop offset="100%" stopColor="#D97706" />
        </LinearGradient>

        {/* Book Left Page Gradient */}
        <LinearGradient id="logoPageLeft" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#E2DCD0" />
          <Stop offset="100%" stopColor="#FFFFFF" />
        </LinearGradient>

        {/* Book Right Page Gradient */}
        <LinearGradient id="logoPageRight" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#FAF6ED" />
        </LinearGradient>
      </Defs>

      {/* Background Rounded Squircle */}
      <Rect
        x="4"
        y="4"
        width="152"
        height="152"
        rx="36"
        fill="url(#logoBgGrad)"
      />

      {/* Inner Glow Border */}
      <Rect
        x="8"
        y="8"
        width="144"
        height="144"
        rx="32"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.22}
        strokeWidth="2"
      />

      {/* Gentle Sunbeam Rays */}
      <G opacity={0.15} fill="#FFFFFF">
        <Polygon points="80,18 84,52 76,52" />
        <Polygon points="108,26 94,54 88,50" />
        <Polygon points="130,46 100,60 98,54" />
        <Polygon points="52,26 66,54 72,50" />
        <Polygon points="30,46 60,60 62,54" />
      </G>

      {/* Guiding Holy Star (8 points) */}
      <G transform="translate(80, 42)">
        <Path
          d="M0,-20 L4,-6 L18,-18 L6,-4 L20,0 L6,4 L18,18 L4,6 L0,20 L-4,6 L-18,18 L-6,4 L-20,0 L-6,-4 L-18,-18 L-4,-6 Z"
          fill="url(#logoGoldGrad)"
        />
        <Circle cx="0" cy="0" r="4.5" fill="#FFFFFF" />
      </G>

      {/* Open Holy Bible - Left & Right Curving Pages */}
      <Path
        d="M80,68 C71,62 52,60 30,65 C26,66 24,70 24,74 L24,116 C24,120 27,122 32,122 C49,118 69,120 80,127 Z"
        fill="url(#logoPageLeft)"
      />
      <Path
        d="M80,68 C89,62 108,60 130,65 C134,66 136,70 136,74 L136,116 C136,120 133,122 128,122 C111,118 91,120 80,127 Z"
        fill="url(#logoPageRight)"
      />

      {/* Center Spine */}
      <Line x1="80" y1="68" x2="80" y2="127" stroke="#C4B89F" strokeWidth="2" />

      {/* Scripture Page Text Lines */}
      <G stroke="#A89E88" strokeWidth="2" strokeLinecap="round" opacity={0.45}>
        <Line x1="38" y1="80" x2="69" y2="77" />
        <Line x1="38" y1="90" x2="69" y2="87" />
        <Line x1="38" y1="100" x2="69" y2="97" />

        <Line x1="91" y1="77" x2="122" y2="80" />
        <Line x1="91" y1="87" x2="122" y2="90" />
        <Line x1="91" y1="97" x2="122" y2="100" />
      </G>

      {/* Sacred Gold Ribbon Marker */}
      <Path
        d="M80,120 L80,140 L84,136 L88,140 L88,122 Z"
        fill="url(#logoGoldGrad)"
      />
    </Svg>
  );

  if (variant === 'icon') {
    return <View style={styles.iconWrapper}>{renderIconSvg()}</View>;
  }

  const isVertical = variant === 'vertical';

  return (
    <View
      style={[
        isVertical ? styles.containerVertical : styles.containerHorizontal,
        { alignItems: isVertical ? 'center' : 'center' },
      ]}
    >
      {renderIconSvg()}

      <View
        style={[
          isVertical ? styles.textGroupVertical : styles.textGroupHorizontal,
          { alignItems: isVertical ? 'center' : 'flex-start' },
        ]}
      >
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.titleBiblia,
              {
                fontSize: titleFontSize,
                color: theme.colors.text,
                fontFamily: 'Nunito_800ExtraBold',
              },
            ]}
          >
            Bíblia{' '}
          </Text>
          <Text
            style={[
              styles.titleGo,
              {
                fontSize: titleFontSize,
                color: '#2563EB',
                fontFamily: 'Nunito_800ExtraBold',
              },
            ]}
          >
            Go
          </Text>
          <View
            style={[
              styles.sparkleDot,
              {
                width: Math.max(5, titleFontSize * 0.22),
                height: Math.max(5, titleFontSize * 0.22),
                backgroundColor: theme.colors.gold,
              },
            ]}
          />
        </View>

        {showSubtitle && (
          <Text
            style={[
              styles.subtitle,
              {
                fontSize: subtitleFontSize,
                color: theme.colors.textMuted,
                fontFamily: 'Nunito_700Bold',
              },
            ]}
          >
            LEIA • ESTUDE • GUARDE
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  containerVertical: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
  },
  textGroupHorizontal: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  textGroupVertical: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleBiblia: {
    letterSpacing: -0.5,
  },
  titleGo: {
    letterSpacing: -0.5,
  },
  sparkleDot: {
    borderRadius: 99,
    marginLeft: 3,
    marginBottom: 6,
  },
  subtitle: {
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
