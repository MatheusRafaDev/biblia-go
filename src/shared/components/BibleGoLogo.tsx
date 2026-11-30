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
  Circle,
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
    sm: 30,
    md: 42,
    lg: 60,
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

  // Catholic Liturgical Colors
  // Burgundy (Vinho Litúrgico Romano) & Sacred Gold (Ouro Sacro)
  const liturgicalWine = theme.isDark ? '#380B14' : '#4A0E17';
  const sacredGold = '#D4AF37';
  const lightGold = '#FDE047';

  const renderCatholicIconSvg = () => (
    <Svg
      width={iconDimensions}
      height={iconDimensions}
      viewBox="0 0 100 100"
      style={{ overflow: 'hidden' }}
    >
      <Defs>
        <LinearGradient id="catholicGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={lightGold} />
          <Stop offset="60%" stopColor={sacredGold} />
          <Stop offset="100%" stopColor="#A16207" />
        </LinearGradient>

        <LinearGradient id="liturgicalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={liturgicalWine} />
          <Stop offset="100%" stopColor="#25050C" />
        </LinearGradient>
      </Defs>

      {/* Liturgical Wine Squircle Container */}
      <Rect
        x="2"
        y="2"
        width="96"
        height="96"
        rx="24"
        fill="url(#liturgicalGrad)"
      />

      {/* Sacred Golden Filigree Border */}
      <Rect
        x="5"
        y="5"
        width="90"
        height="90"
        rx="21"
        fill="none"
        stroke="url(#catholicGold)"
        strokeWidth="1.2"
        strokeOpacity={0.65}
      />

      {/* Catholic Holy Halo / Aureola Disc */}
      <Circle
        cx="50"
        cy="44"
        r="24"
        fill="none"
        stroke="url(#catholicGold)"
        strokeWidth="1"
        strokeOpacity={0.35}
        strokeDasharray="2.5,2.5"
      />

      {/* Sacred Chi-Rho (☧) & Latin Cross Catholic Monogram */}
      <G>
        {/* Latin Cross Vertical Staff */}
        <Line
          x1="50"
          y1="16"
          x2="50"
          y2="76"
          stroke="url(#catholicGold)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Latin Cross Horizontal Bar */}
        <Line
          x1="32"
          y1="34"
          x2="68"
          y2="34"
          stroke="url(#catholicGold)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Serif finials on horizontal bar */}
        <Line x1="32" y1="30" x2="32" y2="38" stroke="url(#catholicGold)" strokeWidth="2.5" strokeLinecap="round" />
        <Line x1="68" y1="30" x2="68" y2="38" stroke="url(#catholicGold)" strokeWidth="2.5" strokeLinecap="round" />

        {/* Rho (P) Loop - The Historic Chi-Rho of Christ */}
        <Path
          d="M 50 16 C 65 16 65 34 50 34"
          fill="none"
          stroke="url(#catholicGold)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Open Evangeliarium / Catholic Scripture Base */}
        <Path
          d="M 50 75 C 41 71 31 71 22 74 C 20.8 74.4 20 73.6 20 72.4 L 20 62 C 20 61 21 60 22 59.8 C 31 57.5 41 57.5 50 61 Z"
          fill="#FAF5EB"
          fillOpacity={0.92}
        />
        <Path
          d="M 50 75 C 59 71 69 71 78 74 C 79.2 74.4 80 73.6 80 72.4 L 80 62 C 80 61 79 60 78 59.8 C 69 57.5 59 57.5 50 61 Z"
          fill="#FAF5EB"
          fillOpacity={0.85}
        />

        {/* Small Golden Cross at base of scripture */}
        <Line x1="50" y1="61" x2="50" y2="75" stroke="#78350F" strokeWidth="1.5" />
      </G>
    </Svg>
  );

  if (variant === 'icon') {
    return <View style={styles.iconWrapper}>{renderCatholicIconSvg()}</View>;
  }

  const isVertical = variant === 'vertical';

  return (
    <View
      style={[
        isVertical ? styles.containerVertical : styles.containerHorizontal,
        { alignItems: 'center' },
      ]}
    >
      {renderCatholicIconSvg()}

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
                color: '#B45309',
                fontFamily: 'Nunito_800ExtraBold',
              },
            ]}
          >
            Católica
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
            SAGRADA ESCRITURA • VERBUM DEI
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
    gap: 4,
  },
  titleBiblia: {
    letterSpacing: -0.3,
  },
  titleGo: {
    letterSpacing: -0.3,
  },
  subtitle: {
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
