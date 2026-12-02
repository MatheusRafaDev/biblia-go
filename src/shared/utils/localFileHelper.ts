import { Platform } from 'react-native';
import { copyOrShareText } from './clipboardHelper';

export interface PickedJsonResult {
  filename: string;
  content: string;
}

/**
 * Exports a JSON string as a downloadable/shareable local file on Web, Electron, Android, and iOS.
 * Never touches any external network or server.
 */
export async function exportLocalJsonFile(
  filename: string,
  jsonContent: string
): Promise<'file' | 'clipboard'> {
  // Web & Electron: trigger native browser file download
  if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return 'file';
    } catch {
      // Fall through to clipboard
    }
  }

  // Native iOS / Android: write via Expo SDK 58 File/Paths API and open system share sheet
  if (Platform.OS !== 'web') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { File, Paths } = require('expo-file-system') as {
        File: new (dir: unknown, name: string) => {
          uri: string;
          write: (content: string) => void;
        };
        Paths: { cache: unknown };
      };
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Sharing = require('expo-sharing') as {
        isAvailableAsync: () => Promise<boolean>;
        shareAsync: (uri: string, opts?: { mimeType?: string; dialogTitle?: string }) => Promise<void>;
      };

      const targetFile = new File(Paths.cache, filename);
      targetFile.write(jsonContent);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(targetFile.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Salvar backup local do Bíblia Go',
        });
        return 'file';
      }
    } catch {
      // Fall through to clipboard/share fallback
    }
  }

  await copyOrShareText(jsonContent, filename);
  return 'clipboard';
}

/**
 * Opens the device's local file picker to select and read a `.json` file.
 * Returns null if the user cancels.
 */
export async function pickLocalJsonFile(): Promise<PickedJsonResult | null> {
  // Web & Electron: hidden <input type="file" accept=".json,application/json">
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            filename: file.name,
            content: String(reader.result ?? ''),
          });
        };
        reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
        reader.readAsText(file, 'utf-8');
      };
      input.click();
    });
  }

  // Native iOS / Android: expo-document-picker + Expo SDK 58 File API
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DocumentPicker = require('expo-document-picker') as {
    getDocumentAsync: (opts?: {
      type?: string | string[];
      copyToCacheDirectory?: boolean;
    }) => Promise<{
      canceled: boolean;
      assets?: { uri: string; name: string }[];
    }>;
  };

  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File } = require('expo-file-system') as {
    File: new (uri: string) => { text: () => Promise<string> };
  };
  const pickedFile = new File(asset.uri);
  const content = await pickedFile.text();
  return { filename: asset.name, content };
}
