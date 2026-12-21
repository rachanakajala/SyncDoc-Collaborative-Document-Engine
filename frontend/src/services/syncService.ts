export interface SyncSession {
  token: string | null;
  docId: string;
  revision: number | null;
}

const syncService = {
  getSyncSession(docId: string, revision: number): SyncSession {
    return {
      token: localStorage.getItem('token'),
      docId,
      revision,
    };
  },

  getWebSocketUrl(docId: string): string {
    const apiUrl =
      import.meta.env.VITE_API_URL || 'http://localhost:8080';

    const wsBase = apiUrl.replace(/^http/, 'ws');

    return `${wsBase}/ws/sync/${encodeURIComponent(docId)}`;
  },
};

export default syncService;
