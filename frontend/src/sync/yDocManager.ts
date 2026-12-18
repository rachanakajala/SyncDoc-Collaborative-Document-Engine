
import * as Y from 'yjs';

export interface ListItem {
  id: string;
  type: 'list_item';
  text: string;
}

export interface DocumentBlock {
  id: string;
  type: string;
  text: string;
  level?: number;
  language?: string;
  content?: unknown;
  children?: unknown[];
}

export interface ASTNode {
  id?: string;
  type: string;
  text?: string;
  content?: unknown;
  level?: number;
  language?: string;
  children?: ASTNode[] | null;
  [key: string]: unknown;
}

let activeDoc: Y.Doc | null = null;
let activeDocId: string | null = null;

function createBlockMap(block: DocumentBlock): Y.Map<unknown> {
  const blockMap = new Y.Map<unknown>();

  blockMap.set('id', block.id);
  blockMap.set('type', block.type);
  blockMap.set('text', block.text);

  if (block.level !== undefined) blockMap.set('level', block.level);
  if (block.language !== undefined) blockMap.set('language', block.language);
  if (block.content !== undefined) blockMap.set('content', block.content);
  if (block.children !== undefined) blockMap.set('children', block.children);

  return blockMap;
}

function createBlockId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `block-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function getYDoc(docId: string): Y.Doc {
  if (!docId.trim()) {
    throw new Error('A valid document ID is required.');
  }

  if (activeDoc && activeDocId === docId) return activeDoc;

  if (activeDoc) activeDoc.destroy();

  activeDoc = new Y.Doc();
  activeDocId = docId;
  activeDoc.getArray<Y.Map<unknown>>('blocks');
  activeDoc.getMap<unknown>('metadata').set('docId', docId);

  return activeDoc;
}

export function getBlocksArray(doc: Y.Doc): Y.Array<Y.Map<unknown>> {
  return doc.getArray<Y.Map<unknown>>('blocks');
}

export function addBlock(doc: Y.Doc, block: DocumentBlock): void {
  getBlocksArray(doc).push([createBlockMap(block)]);
}

export function addBlockAt(
  doc: Y.Doc,
  index: number,
  block: DocumentBlock
): void {
  const blocks = getBlocksArray(doc);
  const safeIndex = Math.max(0, Math.min(index, blocks.length));
  blocks.insert(safeIndex, [createBlockMap(block)]);
}

export function addParagraph(doc: Y.Doc): void {
  addBlock(doc, {
    id: createBlockId(),
    type: 'paragraph',
    text: '',
  });
}

export function addHeading(doc: Y.Doc, level = 1): void {
  addBlock(doc, {
    id: createBlockId(),
    type: 'heading',
    text: '',
    level,
  });
}

export function addCodeBlock(
  doc: Y.Doc,
  language = 'javascript'
): void {
  addBlock(doc, {
    id: createBlockId(),
    type: 'code_block',
    text: '',
    language,
    children: [],
  });
}

export function updateBlockLanguage(
  doc: Y.Doc,
  blockId: string,
  language: string
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block || block.get('type') !== 'code_block') {
    throw new Error('Code block not found.');
  }

  block.set('language', language);
}

export function addBulletList(doc: Y.Doc): void {
  const firstItem: ListItem = {
    id: createBlockId(),
    type: 'list_item',
    text: '',
  };

  addBlock(doc, {
    id: createBlockId(),
    type: 'bullet_list',
    text: '',
    children: [firstItem],
  });
}

export function addListItem(doc: Y.Doc, blockId: string): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block || block.get('type') !== 'bullet_list') {
    throw new Error('Bullet list not found.');
  }

  const items = (block.get('children') as ListItem[] | undefined) ?? [];

  block.set('children', [
    ...items,
    {
      id: createBlockId(),
      type: 'list_item',
      text: '',
    },
  ]);
}

export function updateListItem(
  doc: Y.Doc,
  blockId: string,
  itemId: string,
  text: string
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block || block.get('type') !== 'bullet_list') {
    throw new Error('Bullet list not found.');
  }

  const items = (block.get('children') as ListItem[] | undefined) ?? [];
  const found = items.some((item) => item.id === itemId);

  if (!found) throw new Error('List item not found.');

  block.set(
    'children',
    items.map((item) =>
      item.id === itemId ? { ...item, text } : item
    )
  );
}

export function deleteListItem(
  doc: Y.Doc,
  blockId: string,
  itemId: string
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block || block.get('type') !== 'bullet_list') {
    throw new Error('Bullet list not found.');
  }

  const items = (block.get('children') as ListItem[] | undefined) ?? [];

  if (items.length <= 1) {
    deleteBlock(doc, blockId);
    return;
  }

  block.set(
    'children',
    items.filter((item) => item.id !== itemId)
  );
}

export function updateBlockLevel(
  doc: Y.Doc,
  blockId: string,
  level: number
): void {
  if (![1, 2, 3].includes(level)) {
    throw new Error('Heading level must be 1, 2, or 3.');
  }

  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block) throw new Error(`Block not found: ${blockId}`);
  if (block.get('type') !== 'heading') {
    throw new Error('Only heading blocks can have a heading level.');
  }

  block.set('level', level);
}

export function addBlockAfter(
  doc: Y.Doc,
  blockId: string,
  type: 'paragraph' | 'heading' | 'code_block' | 'bullet_list'
): void {
  const blocks = getBlocksArray(doc);
  const index = blocks.toArray().findIndex(
    (item) => item.get('id') === blockId
  );

  if (index === -1) throw new Error(`Block not found: ${blockId}`);

  const newBlock: DocumentBlock = {
    id: createBlockId(),
    type,
    text: '',
    ...(type === 'heading' ? { level: 2 } : {}),
    ...(type === 'code_block' ? { language: 'javascript' } : {}),
    ...(type === 'code_block' ? { children: [] } : {}),
    ...(type === 'bullet_list'
      ? {
          children: [{
            id: createBlockId(),
            type: 'list_item',
            text: '',
          }],
        }
      : {}),
  };

  addBlockAt(doc, index + 1, newBlock);
}

export function updateBlockText(
  doc: Y.Doc,
  blockId: string,
  text: string
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block) throw new Error(`Block not found: ${blockId}`);

  block.set('text', text);
}

export function updateBlockType(
  doc: Y.Doc,
  blockId: string,
  type: string,
  level?: number
): void {
  const block = getBlocksArray(doc).toArray().find(
    (item) => item.get('id') === blockId
  );

  if (!block) throw new Error(`Block not found: ${blockId}`);

  block.set('type', type);

  if (type === 'heading') {
    block.set('level', level ?? 1);
  } else {
    block.delete('level');
  }

  if (type !== 'code_block') block.delete('language');

  if (type !== 'bullet_list' && type !== 'code_block') {
    block.delete('children');
  }
}

export function deleteBlock(doc: Y.Doc, blockId: string): void {
  const blocks = getBlocksArray(doc);
  const index = blocks.toArray().findIndex(
    (item) => item.get('id') === blockId
  );

  if (index === -1) throw new Error(`Block not found: ${blockId}`);

  blocks.delete(index, 1);
}

export function moveBlock(
  doc: Y.Doc,
  blockId: string,
  direction: -1 | 1
): void {
  const blocks = getBlocksArray(doc);
  const currentBlocks = getDocumentBlocks(doc);

  const currentIndex = currentBlocks.findIndex(
    (block) => block.id === blockId
  );

  if (currentIndex === -1) return;

  const newIndex = currentIndex + direction;

  if (newIndex < 0 || newIndex >= currentBlocks.length) return;

  const updatedBlocks = [...currentBlocks];

  const [movedBlock] = updatedBlocks.splice(currentIndex, 1);
  updatedBlocks.splice(newIndex, 0, movedBlock);

  doc.transact(() => {
    blocks.delete(0, blocks.length);
    blocks.push(updatedBlocks.map(createBlockMap));
  });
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
    if (blocks.length > 0) blocks.delete(0, blocks.length);

    astRoot.children!.forEach((node, index) => {
      if (!node || typeof node.type !== 'string') {
        throw new Error(`Invalid AST block at position ${index}.`);
      }

      const blockMap = createBlockMap({
        id: node.id || `block-${index}`,
        type: node.type,
        text:
          typeof node.text === 'string'
            ? node.text
            : typeof node.content === 'string'
              ? node.content
              : '',
        ...(node.level !== undefined ? { level: node.level } : {}),
        ...(node.language !== undefined
          ? { language: node.language }
          : {}),
        ...(node.content !== undefined ? { content: node.content } : {}),
        ...(Array.isArray(node.children)
          ? { children: node.children }
          : {}),
      });

      blocks.push([blockMap]);
    });
  });
}

export function getDocumentBlocks(doc: Y.Doc): DocumentBlock[] {
  return getBlocksArray(doc).toArray().map((block) => ({
    id: String(block.get('id') ?? ''),
    type: String(block.get('type') ?? 'paragraph'),
    text: String(block.get('text') ?? ''),
    ...(block.get('level') !== undefined
      ? { level: Number(block.get('level')) }
      : {}),
    ...(block.get('language') !== undefined
      ? { language: String(block.get('language')) }
      : {}),
    ...(block.get('content') !== undefined
      ? { content: block.get('content') }
      : {}),
    ...(block.get('children') !== undefined
      ? { children: block.get('children') as unknown[] }
      : {}),
  }));
}

export function getASTFromYDoc(doc: Y.Doc): ASTNode {
  const children: ASTNode[] = getDocumentBlocks(doc).map((block) => ({
    id: block.id,
    type: block.type,
    ...(block.type === 'bullet_list' || block.type === 'code_block'
      ? {}
      : { text: block.text }),
    ...(block.level !== undefined ? { level: block.level } : {}),
    ...(block.language !== undefined ? { language: block.language } : {}),
    ...(block.content !== undefined ? { content: block.content } : {}),
    ...(block.children !== undefined
      ? { children: block.children as ASTNode[] }
      : {}),
    ...(block.type === 'code_block' ? { code: block.text } : {}),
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
