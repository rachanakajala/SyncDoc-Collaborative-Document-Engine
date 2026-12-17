
import * as Y from 'yjs';

export interface DocumentBlock {
  id: string;
  type: string;
  text: string;
  level?: number;
  content?: unknown;
  children?: unknown[];
}

export interface ASTNode {
  id?: string;
  type: string;
  text?: string;
  content?: unknown;
  level?: number;
  children?: ASTNode[] | null;
  [key: string]: unknown;
}

let activeDoc: Y.Doc | null = null;
let activeDocId: string | null = null;

export function getYDoc(docId: string): Y.Doc {
  if (!docId.trim()) {
    throw new Error('A valid document ID is required.');
  }

  if (activeDoc && activeDocId === docId) {
    return activeDoc;
  }

  if (activeDoc) {
    activeDoc.destroy();
  }

  activeDoc = new Y.Doc();
  activeDocId = docId;
  activeDoc.getArray<Y.Map<unknown>>('blocks');
  activeDoc.getMap<unknown>('metadata').set('docId', docId);

  return activeDoc;
}

export function getBlocksArray(
  doc: Y.Doc
): Y.Array<Y.Map<unknown>> {
  return doc.getArray<Y.Map<unknown>>('blocks');
}

export function addBlock(
  doc: Y.Doc,
  block: DocumentBlock
): void {
  const blockMap = new Y.Map<unknown>();

  blockMap.set('id', block.id);
  blockMap.set('type', block.type);
  blockMap.set('text', block.text);

  if (block.level !== undefined) blockMap.set('level', block.level);
  if (block.content !== undefined) blockMap.set('content', block.content);
  if (block.children !== undefined) blockMap.set('children', block.children);

  getBlocksArray(doc).push([blockMap]);
}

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

export function hydrateYDocFromAST(
  doc: Y.Doc,
  astRoot: ASTNode
): void {
  if (
    !astRoot ||
    typeof astRoot !== 'object' ||
    !Array.isArray(astRoot.children)
  ) {
    throw new Error('Invalid document AST: expected root children array.');
  }

  const blocks = getBlocksArray(doc);

  doc.transact(() => {
    if (blocks.length > 0) {
      blocks.delete(0, blocks.length);
    }

    astRoot.children!.forEach((node, index) => {
      if (!node || typeof node.type !== 'string') {
        throw new Error(`Invalid AST block at position ${index}.`);
      }

      const blockMap = new Y.Map<unknown>();

      blockMap.set('id', node.id || `block-${index}`);
      blockMap.set('type', node.type);
      blockMap.set(
        'text',
        typeof node.text === 'string'
          ? node.text
          : typeof node.content === 'string'
            ? node.content
            : ''
      );

      if (node.level !== undefined) blockMap.set('level', node.level);
      if (node.content !== undefined) blockMap.set('content', node.content);
      if (node.children !== undefined) blockMap.set('children', node.children);

      blocks.push([blockMap]);
    });
  });
}

export function getDocumentBlocks(
  doc: Y.Doc
): DocumentBlock[] {
  return getBlocksArray(doc).toArray().map((block) => ({
    id: String(block.get('id')),
    type: String(block.get('type')),
    text: String(block.get('text') ?? ''),
    ...(block.get('level') !== undefined
      ? { level: Number(block.get('level')) }
      : {}),
    ...(block.get('content') !== undefined
      ? { content: block.get('content') }
      : {}),
    ...(block.get('children') !== undefined
      ? { children: block.get('children') as unknown[] }
      : {}),
  }));
}

// Convert the current Yjs blocks into the backend's AST format.
export function getASTFromYDoc(doc: Y.Doc): ASTNode {
  const children: ASTNode[] = getDocumentBlocks(doc).map((block) => ({
    id: block.id,
    type: block.type,
    text: block.text,
    ...(block.level !== undefined ? { level: block.level } : {}),
    ...(block.content !== undefined ? { content: block.content } : {}),
    ...(block.children !== undefined
      ? { children: block.children as ASTNode[] }
      : {}),
  }));

  return {
    id: 'root',
    type: 'doc',
    children,
  };
}

export function destroyYDoc(): void {
  if (activeDoc) {
    activeDoc.destroy();
    activeDoc = null;
    activeDocId = null;
  }
}
