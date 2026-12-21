import {
  REMOTE_UPDATE_ORIGIN,
  subscribeToYDocUpdates,
  applyRemoteYDocUpdate,
  encodeYDocState,
} from './yDocManager';
import syncService from '../services/syncService';
import type * as Y from 'yjs';

export type SyncStatus =
  | 'connecting'
  | 'synced'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface PresenceMetadata {
  userId?: string;
  userName?: string;
  color?: string;
  cursor?: {
    blockId: string;
    position: number;
  };
}

interface SyncCallbacks {
  onStatusChange?: (status: SyncStatus) => void;
  onPresence?: (presence: PresenceMetadata) => void;
  onError?: (message: string) => void;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

export function connectDocumentSync(
  docId: string,
  doc: Y.Doc,
  revision: number,
  callbacks: SyncCallbacks = {},
): () => void {
  const session = syncService.getSyncSession(docId, revision);
  const socket = new WebSocket(syncService.getWebSocketUrl(docId));
  socket.binaryType = 'arraybuffer';

  let closed = false;

  const setStatus = (status: SyncStatus) => {
    callbacks.onStatusChange?.(status);
  };

  setStatus('connecting');

  const unsubscribe = subscribeToYDocUpdates(
    doc,
    (update, origin) => {
      if (
        origin !== REMOTE_UPDATE_ORIGIN &&
        socket.readyState === WebSocket.OPEN
      ) {
        socket.send(toArrayBuffer(update));
      }
    },
  );

  socket.onopen = () => {
    if (closed) return;

    socket.send(JSON.stringify({
      type: 'auth',
      docId: session.docId,
      token: session.token,
      revision: session.revision,
    }));

    socket.send(toArrayBuffer(encodeYDocState(doc)));
  };

  socket.onmessage = async (event: MessageEvent) => {
    if (closed) return;

    try {
      if (event.data instanceof ArrayBuffer) {
        applyRemoteYDocUpdate(doc, new Uint8Array(event.data));
        return;
      }

      if (event.data instanceof Blob) {
        const buffer = await event.data.arrayBuffer();
        if (!closed) {
          applyRemoteYDocUpdate(doc, new Uint8Array(buffer));
        }
        return;
      }

      if (typeof event.data === 'string') {
        const message = JSON.parse(event.data);

        if (message.type === 'sync-ready') {
          setStatus('synced');
        } else if (message.type === 'presence') {
          callbacks.onPresence?.(message.presence);
        } else if (message.type === 'error') {
          callbacks.onError?.(message.message || 'Synchronization error');
        }
      }
    } catch {
      callbacks.onError?.('Unable to process a synchronization message.');
    }
  };

  socket.onerror = () => {
    if (!closed) {
      setStatus('error');
      callbacks.onError?.('WebSocket connection failed.');
    }
  };

  socket.onclose = () => {
    if (!closed) setStatus('disconnected');
  };

  return () => {
    closed = true;
    unsubscribe();
    socket.close();
    setStatus('disconnected');
  };
}

