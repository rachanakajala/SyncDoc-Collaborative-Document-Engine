
import * as Y from 'yjs';

export interface DocumentBlock {
  id: string;
  type: 'paragraph' | 'heading';
  text: string;
  level?: number;
}

let activeDoc: Y.Doc | null = null;
let activeDocId: string | null = null;

// Get the current document or initialize a new Y.Doc.
export function getYDoc(docId: string): Y.Doc {
  if (!docId.trim()) {
    throw new Error('A valid document ID is required.');
  }

  if (activeDoc && activeDocId === docId) {
    return activeDoc;
  }

  // Destroy the previous document when switching documents.
  if (activeDoc) {
    activeDoc.destroy();
  }

  activeDoc = new Y.Doc();
  activeDocId = docId;

  // Initialize shared document structures.
  activeDoc.getArray<Y.Map<unknown>>('blocks');
  activeDoc.getMap<unknown>('metadata').set('docId', docId);

  return activeDoc;
}

// Get the ordered blocks array.
export function getBlocksArray(
  doc: Y.Doc
): Y.Array<Y.Map<unknown>> {
  return doc.getArray<Y.Map<unknown>>('blocks');
}

// Add a block to the shared document.
export function addBlock(
  doc: Y.Doc,
  block: DocumentBlock
): void {
  const blocks = getBlocksArray(doc);
  const blockMap = new Y.Map<unknown>();

  blockMap.set('id', block.id);
  blockMap.set('type', block.type);
  blockMap.set('text', block.text);

  if (block.level !== undefined) {
    blockMap.set('level', block.level);
  }

  blocks.push([blockMap]);
}

// Update an existing block's text.
export function updateBlockText(
  doc: Y.Doc,
  blockId: string,
  text: string
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block) {
    throw new Error(`Block not found: ${blockId}`);
  }

  block.set('text', text);
}

// Read all blocks as ordinary JavaScript objects.
export function getDocumentBlocks(
  doc: Y.Doc
): DocumentBlock[] {
  return getBlocksArray(doc).toArray().map((block) => ({
    id: String(block.get('id')),
    type: block.get('type') as DocumentBlock['type'],
    text: String(block.get('text') ?? ''),
    ...(block.get('level') !== undefined
      ? { level: Number(block.get('level')) }
      : {}),
  }));
}

// Destroy the active document and clear its reference.
export function destroyYDoc(): void {
  if (activeDoc) {
    activeDoc.destroy();
    activeDoc = null;
    activeDocId = null;
  }
}
