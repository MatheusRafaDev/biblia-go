import { Share, Platform } from 'react-native';

/**
 * Robust cross-platform helper to copy text to clipboard on web
 * and share/copy on native mobile (iOS / Android).
 */
export async function copyOrShareText(text: string, title?: string): Promise<boolean> {
  if (!text) return false;

  // 1. Web navigator.clipboard check
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to Share if clipboard permissions are denied
    }
  }

  // 2. React Native Share sheet fallback for mobile devices
  try {
    const content = Platform.select({
      ios: { message: text, title },
      default: { message: text, title },
    });
    const result = await Share.share(content);
    return result.action !== Share.dismissedAction;
  } catch {
    return false;
  }
}

export const copyToClipboard = copyOrShareText;
