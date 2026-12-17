
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import documentService, {
  type DocumentSummary,
} from '../services/documentService';

function DashboardPage() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDocuments() {
      try {
        setLoading(true);
        setError('');

        const result = await documentService.getDocuments();

        if (isMounted) {
          setDocuments(result);
        }
      } catch (err) {
        if (isMounted) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to load your documents.';
          setError(message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadDocuments();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <main>
      <h1>SyncDoc Dashboard</h1>
      <p>Welcome to your collaborative workspace.</p>

      <section>
        <h2>Your Documents</h2>

        {loading && <p>Loading your documents...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && documents.length === 0 && (
          <p>No documents found. Create your first document to get started.</p>
        )}

        {!loading && !error && documents.length > 0 && (
          <ul>
            {documents.map((document) => (
              <li key={document.docId}>
                <h3>{document.title}</h3>
                <p>Document ID: {document.docId}</p>
                <p>Revision: {document.revision}</p>
                <Link to={`/docs/${encodeURIComponent(document.docId)}`}>
                  Open document
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default DashboardPage;
