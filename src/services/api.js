import Constants from 'expo-constants';
import { Platform } from 'react-native';

// This checkout is nested at htdocs/SIMS/SIMS, so Apache serves its API here.
const API_PATH = process.env.EXPO_PUBLIC_API_PATH || '/SIMS/SIMS/api';
const DEFAULT_API_URL = `http://localhost${API_PATH}`;

export function getDefaultApiUrl() {
  if (Platform.OS !== 'web') {
    const hostUri = Constants.expoConfig?.hostUri || '';
    const match = hostUri.match(/^(?:https?:\/\/|exp:\/\/)?(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?\/?$/);
    if (match) return `http://${match[1]}${API_PATH}`;
  }

  return DEFAULT_API_URL;
}

export async function apiRequest(baseUrl, path, { method = 'GET', token, body } = {}) {
  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(`Can't reach the API at ${baseUrl}. Check that your phone can open ${baseUrl}/health and that both devices are on the same Wi-Fi.`);
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.error || `Request failed (${response.status}).`);
  }
  return result;
}

export async function apiUpload(baseUrl, path, { token, file, fields = {} }) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') form.append(key, String(value));
  });
  if (Platform.OS === 'web') {
    // Expo DocumentPicker returns the browser's File object in `file` on web.
    // FormData does not understand React Native's { uri, name, type } shape.
    if (!(file.file instanceof Blob)) {
      throw new Error('The selected file is not available to the browser. Please choose it again.');
    }
    form.append('file', file.file, file.name || 'student-document');
  } else {
    form.append('file', {
      uri: file.uri,
      name: file.name || 'student-document',
      type: file.mimeType || 'application/octet-stream',
    });
  }

  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });
  } catch {
    throw new Error(`Can't reach the API at ${baseUrl}. Check that the server is available and both devices are connected.`);
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.error || `Upload failed (${response.status}).`);
  }
  return result;
}
