
import api from './api';

export interface ASTNode {
  id?: string;
  type: string;
  children?: ASTNode[] | null;
  [key: string]: unknown;
}

export interface DocumentPayload {
  title: string;
  content: string;
}

const documentService = {
  // Create a document with serialized AST content.
  async createDocument(title: string, astRoot: ASTNode) {
    const payload: DocumentPayload = {
      title,
      content: JSON.stringify(astRoot),
    };

    const response = await api.post('/api/documents', payload);
    return response.data;
  },

  // Update a document and its AST content.
  async updateDocument(
    docId: string,
    title: string,
    astRoot: ASTNode
  ) {
    const payload: DocumentPayload = {
      title,
      content: JSON.stringify(astRoot),
    };

    const response = await api.put(
      `/api/documents/${encodeURIComponent(docId)}`,
      payload
    );

    return response.data;
  },

  // Retrieve a saved document.
  async getDocument(docId: string) {
    const response = await api.get(
      `/api/documents/${encodeURIComponent(docId)}`
    );

    return response.data;
  },

  // Convert the stored JSON string back into an AST.
  parseDocumentContent(content: string): ASTNode {
    const parsed: unknown = JSON.parse(content);

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error('Invalid document AST: expected a JSON object.');
    }

    return parsed as ASTNode;
  },
};

export default documentService;
