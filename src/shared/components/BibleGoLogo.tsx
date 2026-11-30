import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  G,
  Path,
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
  showSubtitle = false,
}: BibleGoLogoProps) {
  const theme = useAppTheme();

  // Dimensions based on size
  const iconDimensions = {
    sm: 28,
    md: 38,
    lg: 56,
  }[size];

  const titleFontSize = {
    sm: 17,
    md: 22,
    lg: 30,
  }[size];

  const subtitleFontSize = {
    sm: 9,
    md: 10,
    lg: 12,
  }[size];

  // Minimalist palette
  const iconBgColor = theme.isDark ? '#1E293B' : '#0F172A';
  const pageColor = '#F8FAFC';

  const renderMinimalistIconSvg = () => (
    <Svg
      width={iconDimensions}
      height={iconDimensions}
      viewBox="0 0 100 100"
      style={{ overflow: 'hidden' }}
    >
      <Defs>
        <LinearGradient id="minimalGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#F59E0B" />
          <Stop offset="100%" stopColor="#D97706" />
        </LinearGradient>
      </Defs>

      {/* Clean Squircle Badge */}
      <Rect
        x="2"
        y="2"
        width="96"
        height="96"
        rx="26"
        fill={iconBgColor}
      />

      {/* Subtle Inner Border */}
      <Rect
        x="3"
        y="3"
        width="94"
        height="94"
        rx="25"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.08}
        strokeWidth="1.5"
      />

      {/* Minimalist Open Bible Pages - Clean Geometric Vectors */}
      <G transform="translate(0, 4)">
        {/* Left Page Wing */}
        <Path
          d="M 50 67 C 39 60 27 60 17 64 C 15.5 64.5 14 63.5 14 61.8 L 14 36.2 C 14 35 15.2 34 16.5 33.6 C 27 30 39 30.5 50 37.5 Z"
          fill={pageColor}
          fillOpacity={0.95}
        />

        {/* Right Page Wing */}
        <Path
          d="M 50 67 C 61 60 73 60 83 64 C 84.5 64.5 86 63.5 86 61.8 L 86 36.2 C 86 35 84.8 34 83.5 33.6 C 73 30 61 30.5 50 37.5 Z"
          fill={pageColor}
          fillOpacity={0.88}
        />

        {/* Minimal Center Fold Line */}
        <Line
          x1="50"
          y1="38"
          x2="50"
          y2="66"
          stroke={iconBgColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Minimal Golden Cross at Apex */}
        <Line
          x1="50"
          y1="16"
          x2="50"
          y2="31"
          stroke="url(#minimalGold)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Line
          x1="43"
          y1="22"
          x2="57"
          y2="22"
          stroke="url(#minimalGold)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </G>
    </Svg>
  );

  if (variant === 'icon') {
    return <View style={styles.iconWrapper}>{renderMinimalistIconSvg()}</View>;
  }

  const isVertical = variant === 'vertical';

  return (
    <View
      style={[
        isVertical ? styles.containerVertical : styles.containerHorizontal,
        { alignItems: 'center' },
      ]}
    >
      {renderMinimalistIconSvg()}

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
            Bíblia
          </Text>
          <Text
            style={[
              styles.titleGo,
              {
                fontSize: titleFontSize,
                color: theme.colors.gold,
                fontFamily: 'Nunito_800ExtraBold',
              },
            ]}
          >
            Go
          </Text>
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
            A PALAVRA DE DEUS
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
    gap: 10,
  },
  containerVertical: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
  },
  textGroupHorizontal: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  textGroupVertical: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  titleBiblia: {
    letterSpacing: -0.4,
  },
  titleGo: {
    letterSpacing: -0.4,
  },
  subtitle: {
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
