
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import documentService from '../services/documentService';
import {
  getYDoc,
  getDocumentBlocks,
  getASTFromYDoc,
  updateBlockText,
  type DocumentBlock,
} from '../sync/yDocManager';

function EditorPage() {
  const { docId } = useParams<{ docId: string }>();

  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<DocumentBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDocument() {
      if (!docId) {
        setError('Document ID is missing.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const ydoc = getYDoc(docId);
        const document =
          await documentService.loadDocumentIntoYDoc(docId, ydoc);

        if (isMounted) {
          setTitle(document.title);
          setBlocks(getDocumentBlocks(ydoc));
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load this document.',
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDocument();

    return () => {
      isMounted = false;
    };
  }, [docId]);

  function handleBlockChange(blockId: string, text: string) {
    if (!docId) return;

    const ydoc = getYDoc(docId);
    updateBlockText(ydoc, blockId, text);
    setBlocks(getDocumentBlocks(ydoc));
    setMessage('');
  }

  async function handleSave() {
    if (!docId) return;

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const ydoc = getYDoc(docId);
      const ast = getASTFromYDoc(ydoc);

      await documentService.updateDocument(docId, title, ast);

      setMessage('Document saved successfully.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save the document.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>Document Editor</h1>
      <p>Document ID: {docId}</p>

      {loading && <p>Loading document...</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {!loading && (
        <section>
          <label htmlFor="document-title">Document title</label>
          <input
            id="document-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setMessage('');
            }}
          />

          <h2>Document Content</h2>

          {blocks.length === 0 ? (
            <p>This document has no content blocks yet.</p>
          ) : (
            blocks.map((block) => (
              <div key={block.id}>
                <label htmlFor={`block-${block.id}`}>
                  {block.type === 'heading' ? 'Heading' : 'Paragraph'}
                </label>
                <textarea
                  id={`block-${block.id}`}
                  value={block.text}
                  onChange={(event) =>
                    handleBlockChange(block.id, event.target.value)
                  }
                  rows={block.type === 'heading' ? 2 : 4}
                />
              </div>
            ))
          )}

          <button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Document'}
          </button>
        </section>
      )}
    </main>
  );
}

export default EditorPage;
