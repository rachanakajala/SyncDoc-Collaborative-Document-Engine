
export interface SyncSession {
  token: string | null;
  docId: string | null;
  revision: number | null;
}

const syncService = {
  // Prepare authentication and document details for WebSocket sync.
  getSyncSession(docId: string, revision: number): SyncSession {
    return {
      token: localStorage.getItem('token'),
      docId,
      revision,
    };
  },

  // Prepare the future WebSocket connection URL.
  getWebSocketUrl(): string {
    const apiUrl =
      import.meta.env.VITE_API_URL || 'http://localhost:8080';

    return apiUrl.replace(/^http/, 'ws') + '/ws/sync';
  },
};

export default syncService;
