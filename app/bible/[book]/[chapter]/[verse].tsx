import React, { useEffect } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { parsePassageDeepLink } from '@/src/shared/utils/deepLinkHelper';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';

export default function DeepLinkVerseScreen() {
  const { book, chapter, verse } = useLocalSearchParams<{
    book?: string;
    chapter?: string;
    verse?: string;
  }>();
  const goToPassage = useReaderStore((s) => s.goToPassage);

  useEffect(() => {
    const parsed = parsePassageDeepLink(book, chapter, verse);
    if (parsed) {
      goToPassage(parsed.bookId, parsed.chapter, parsed.verse);
    }
  }, [book, chapter, verse, goToPassage]);

  return <Redirect href="/(tabs)/bible" />;
}
