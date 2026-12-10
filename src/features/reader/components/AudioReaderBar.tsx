import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { DbVerse } from '@/src/shared/db/types';
import { speakText, stopSpeaking } from '@/src/shared/utils/speechHelper';

interface AudioReaderBarProps {
  verses: DbVerse[];
  bookName: string;
  chapter: number;
  startVerseNumber?: number | null;
  triggerKey?: number;
  onActiveVerseChange?: (verseNumber: number | null) => void;
  onChapterFinished?: () => void;
  onClose: () => void;
}

const SPEEDS = [1.0, 1.25, 1.5, 0.75];

export function AudioReaderBar({
  verses,
  bookName,
  chapter,
  startVerseNumber,
  triggerKey = 0,
  onActiveVerseChange,
  onChapterFinished,
  onClose,
}: AudioReaderBarProps) {
  const theme = useAppTheme();
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);

  const rate = SPEEDS[speedIndex];
  const hasVerses = verses.length > 0;
  const currentVerse = verses[currentIdx];

  const isStoppedRef = useRef(false);
  const versesRef = useRef(verses);
  const onActiveVerseChangeRef = useRef(onActiveVerseChange);
  const onChapterFinishedRef = useRef(onChapterFinished);
  const speakVerseRef = useRef<(index: number, customRate?: number) => void>(() => {});

  useEffect(() => {
    versesRef.current = verses;
    onActiveVerseChangeRef.current = onActiveVerseChange;
    onChapterFinishedRef.current = onChapterFinished;
  }, [verses, onActiveVerseChange, onChapterFinished]);

  const stopAudio = useCallback(() => {
    isStoppedRef.current = true;
    void stopSpeaking();
    setIsPlaying(false);
    onActiveVerseChangeRef.current?.(null);
  }, []);

  const speakVerse = useCallback(
    (index: number, customRate?: number) => {
      const currentVerses = versesRef.current;
      if (!currentVerses || index < 0 || index >= currentVerses.length) {
        stopAudio();
        return;
      }

      isStoppedRef.current = false;
      const v = currentVerses[index];
      setCurrentIdx(index);
      setIsPlaying(true);
      onActiveVerseChangeRef.current?.(v.verse);

      const textToSpeak = `${v.verse}. ${v.text}`;
      void speakText(textToSpeak, {
        language: 'pt-BR',
        rate: customRate ?? rate,
        onDone: () => {
          if (isStoppedRef.current) return;
          const latestVerses = versesRef.current;
          if (index + 1 < latestVerses.length) {
            speakVerseRef.current(index + 1, customRate ?? rate);
          } else if (onChapterFinishedRef.current) {
            onChapterFinishedRef.current();
          } else {
            stopAudio();
          }
        },
        onError: () => {
          if (isStoppedRef.current) return;
          setIsPlaying(false);
        },
      });
    },
    [rate, stopAudio]
  );

  useEffect(() => {
    speakVerseRef.current = speakVerse;
  }, [speakVerse]);

  const handlePlayPause = () => {
    if (isPlaying) {
      isStoppedRef.current = true;
      void stopSpeaking();
      setIsPlaying(false);
    } else {
      speakVerse(currentIdx);
    }
  };

  const handlePrev = () => {
    if (!verses || verses.length === 0) return;
    const nextIdx = Math.max(0, currentIdx - 1);
    setCurrentIdx(nextIdx);
    if (isPlaying) {
      speakVerse(nextIdx);
    } else {
      onActiveVerseChange?.(verses[nextIdx]?.verse ?? null);
    }
  };

  const handleNext = () => {
    if (!verses || verses.length === 0) return;
    const nextIdx = Math.min(verses.length - 1, currentIdx + 1);
    setCurrentIdx(nextIdx);
    if (isPlaying) {
      speakVerse(nextIdx);
    } else {
      onActiveVerseChange?.(verses[nextIdx]?.verse ?? null);
    }
  };

  const handleCycleSpeed = () => {
    const nextSpeedIdx = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(nextSpeedIdx);
    if (isPlaying) {
      speakVerse(currentIdx, SPEEDS[nextSpeedIdx]);
    }
  };

  // Auto-start on mount, chapter change, or explicit startVerseNumber selection
  useEffect(() => {
    if (!hasVerses) {
      return;
    }
    const currentVerses = versesRef.current;
    const startIdx =
      startVerseNumber != null
        ? Math.max(0, currentVerses.findIndex((v) => v.verse === startVerseNumber))
        : 0;
    const timer = setTimeout(() => {
      setCurrentIdx(startIdx);
      speakVerseRef.current(startIdx);
    }, 0);

    return () => {
      clearTimeout(timer);
      stopAudio();
    };
  }, [chapter, bookName, startVerseNumber, triggerKey, hasVerses, stopAudio]);

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.floatingBarBg,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {/* Top info row */}
      <View style={styles.infoRow}>
        <View style={styles.titleGroup}>
          <Ionicons name="volume-high" size={16} color={theme.colors.floatingBarAccent} />
          <Text
            style={[styles.titleText, { color: theme.colors.floatingBarText }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {hasVerses ? `${bookName} ${chapter}:${currentVerse?.verse ?? 1}` : `${bookName} ${chapter}`}
          </Text>
        </View>

        <Text style={[styles.progressText, { color: theme.colors.floatingBarAccent }]}>
          {hasVerses ? currentIdx + 1 : 0} de {verses.length}
        </Text>

        <TouchableOpacity
          onPress={onClose}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Fechar leitor de áudio"
        >
          <Ionicons name="close" size={20} color={theme.colors.floatingBarText} />
        </TouchableOpacity>
      </View>

      {/* Chapter Audio Progress Track */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: theme.colors.floatingBarAccent,
              width: `${verses.length > 0 ? Math.round(((currentIdx + 1) / verses.length) * 100) : 0}%`,
            },
          ]}
        />
      </View>

      {/* Controls row */}
      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={styles.speedBtn}
          onPress={handleCycleSpeed}
          accessibilityRole="button"
          accessibilityLabel={`Velocidade de leitura: ${rate}x`}
        >
          <Text style={[styles.speedText, { color: theme.colors.floatingBarText }]}>{rate}x</Text>
        </TouchableOpacity>

        <View style={styles.playbackGroup}>
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handlePrev}
            disabled={currentIdx <= 0}
            accessibilityRole="button"
            accessibilityLabel="Versículo anterior"
          >
            <Ionicons
              name="play-back"
              size={22}
              color={currentIdx <= 0 ? 'rgba(250,247,240,0.35)' : theme.colors.floatingBarText}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.playPauseBtn, { backgroundColor: theme.colors.floatingBarAccent }]}
            onPress={handlePlayPause}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pausar áudio' : 'Reproduzir áudio'}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={22}
              color={theme.colors.floatingBarOnAccent}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handleNext}
            disabled={currentIdx >= verses.length - 1}
            accessibilityRole="button"
            accessibilityLabel="Próximo versículo"
          >
            <Ionicons
              name="play-forward"
              size={22}
              color={
                currentIdx >= verses.length - 1
                  ? 'rgba(250,247,240,0.35)'
                  : theme.colors.floatingBarText
              }
            />
          </TouchableOpacity>
        </View>

        <View style={styles.emptySpacer} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 8,
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
    flexShrink: 1,
  },
  progressText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  speedBtn: {
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 18,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  speedText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  playbackGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  controlBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySpacer: {
    width: 48,
  },
});
