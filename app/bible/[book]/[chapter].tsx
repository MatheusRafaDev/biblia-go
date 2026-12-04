import React, { useEffect } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { parsePassageDeepLink } from '@/src/shared/utils/deepLinkHelper';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';

export default function DeepLinkChapterScreen() {
  const { book, chapter } = useLocalSearchParams<{ book?: string; chapter?: string }>();
  const goToPassage = useReaderStore((s) => s.goToPassage);

  useEffect(() => {
    const parsed = parsePassageDeepLink(book, chapter);
    if (parsed) {
      goToPassage(parsed.bookId, parsed.chapter);
    }
  }, [book, chapter, goToPassage]);

  return <Redirect href="/(tabs)/bible" />;
}
