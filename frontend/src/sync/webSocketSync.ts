import {
  REMOTE_UPDATE_ORIGIN,
  subscribeToYDocUpdates,
  applyRemoteYDocUpdate,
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
  fullName?: string;
  email?: string;
  sessionId?: string;
  color?: string;
  cursor?: {
    blockId: string;
    position: number;
  };
}

interface SyncCallbacks {
  onStatusChange?: (status: SyncStatus) => void;
  onPresence?: (presence: PresenceMetadata[]) => void;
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
  void revision;


  const MAX_RETRIES = 5;
  let socket: WebSocket | null = null;
  let retryCount = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let manuallyClosed = false;

  const setStatus = (status: SyncStatus) => {
    if (!manuallyClosed) {
      callbacks.onStatusChange?.(status);
    }
  };

  setStatus('connecting');

  const unsubscribe = subscribeToYDocUpdates(
    doc,
    (update, origin) => {
      if (
        origin !== REMOTE_UPDATE_ORIGIN &&
        socket?.readyState === WebSocket.OPEN
      ) {
        socket.send(toArrayBuffer(update));
      }
    },
  );

  function createSocket() {
    if (manuallyClosed) return;

    const currentSocket = new WebSocket(
      syncService.getWebSocketUrl(docId),
    );

    socket = currentSocket;
    currentSocket.binaryType = 'arraybuffer';

    currentSocket.onopen = () => {
      if (manuallyClosed || socket !== currentSocket) return;

      console.log('[SyncDoc WS] Connected successfully');

      currentSocket.send(
        JSON.stringify({
          action: 'SUBSCRIBE_DOC',
          documentId: docId,
        })
      );

      console.log('[SyncDoc WS] SUBSCRIBE_DOC sent');
    };

    currentSocket.onmessage = async (event: MessageEvent) => {
      if (manuallyClosed || socket !== currentSocket) return;

      try {
        if (typeof event.data === 'string') {
          console.log('[SyncDoc WS] Received message:', event.data);
        } else if (event.data instanceof ArrayBuffer) {
          console.log('[SyncDoc WS] Received binary frame:', event.data.byteLength, 'bytes');
        } else if (event.data instanceof Blob) {
          console.log('[SyncDoc WS] Received Blob:', event.data.size, 'bytes');
        }

        if (event.data instanceof ArrayBuffer) {
          applyRemoteYDocUpdate(doc, new Uint8Array(event.data));
          return;
        }

        if (event.data instanceof Blob) {
          const buffer = await event.data.arrayBuffer();

          if (!manuallyClosed && socket === currentSocket) {
            applyRemoteYDocUpdate(doc, new Uint8Array(buffer));
          }
          return;
        }

        if (typeof event.data === 'string') {
          const message = JSON.parse(event.data);

          if (message.type === 'sync-ready' || message.type === 'LOCK_SNAPSHOT') {
            retryCount = 0;
            setStatus('synced');
          } else if (message.type === 'presence') {
            const rawPresence = message.presence;
            const incomingUsers: PresenceMetadata[] = Array.isArray(rawPresence)
              ? rawPresence
              : Array.isArray(rawPresence?.users)
                ? rawPresence.users
                : rawPresence
                  ? [rawPresence]
                  : [];

            const uniqueUsers = new Map<string, PresenceMetadata>();

            incomingUsers.forEach((user) => {
              const key = user.sessionId ||
                user.userId ||
                user.email ||
                user.fullName ||
                user.userName;

              if (key) uniqueUsers.set(key, user);
            });

            callbacks.onPresence?.(Array.from(uniqueUsers.values()));
          } else if (message.type === 'error') {
            callbacks.onError?.(
              message.message || 'Synchronization error',
            );
          }
        }
      } catch {
        callbacks.onError?.(
          'Unable to process a synchronization message.',
        );
      }
    };

    currentSocket.onerror = (event) => {
      console.error('[SyncDoc WS] Connection error:', event);

      if (
        !manuallyClosed &&
        currentSocket.readyState !== WebSocket.CLOSING &&
        currentSocket.readyState !== WebSocket.CLOSED
      ) {
        currentSocket.close();
      }
    };

    currentSocket.onclose = (event) => {
      console.error(
        '[SyncDoc WS] Closed:',
        event.code,
        event.reason,
        'Clean:',
        event.wasClean
      );

      if (manuallyClosed || socket !== currentSocket) return;

      if (retryCount < MAX_RETRIES) {
        setStatus('reconnecting');

        const delay = Math.min(
          1000 * 2 ** retryCount,
          10000,
        );

        retryCount += 1;

        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          createSocket();
        }, delay);
      } else {
        setStatus('error');
        callbacks.onError?.(
          'Unable to reconnect after 5 attempts. Please refresh the document.',
        );
      }
    };
  }

  createSocket();

  return () => {
    manuallyClosed = true;

    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    unsubscribe();

    if (
      socket &&
      socket.readyState !== WebSocket.CLOSED
    ) {
      socket.close();
    }

    callbacks.onStatusChange?.('disconnected');
  };
}
