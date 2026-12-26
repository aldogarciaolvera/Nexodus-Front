import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

const STORAGE_DIR_NAME = 'nexodus_storage';

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_') + '.json';
}

function getStorageDirectory(): Directory {
  const dir = new Directory(Paths.document, STORAGE_DIR_NAME);
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

function getStorageFile(key: string): File {
  return new File(getStorageDirectory(), sanitizeKey(key));
}

/**
 * Persistent non-sensitive key-value storage backed by expo-file-system (no 2048-byte SecureStore limit).
 * Automatically migrates legacy values stored in SecureStore on first read.
 */
export const localStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }

    try {
      const file = getStorageFile(key);
      if (file.exists) {
        return await file.text();
      }
    } catch {
      // Fall through to legacy migration check
    }

    // Transparent one-time migration from SecureStore
    try {
      const legacyValue = await SecureStore.getItemAsync(key);
      if (legacyValue !== null) {
        await this.setItem(key, legacyValue);
        try {
          await SecureStore.deleteItemAsync(key);
        } catch {
          // Ignore cleanup failure
        }
        return legacyValue;
      }
    } catch {
      // Ignore SecureStore read errors
    }

    return null;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore quota errors
      }
      return;
    }

    const file = getStorageFile(key);
    file.write(value);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore
      }
      return;
    }

    try {
      const file = getStorageFile(key);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore
    }

    // Also clean up any legacy SecureStore entry
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore
    }
  },
};
