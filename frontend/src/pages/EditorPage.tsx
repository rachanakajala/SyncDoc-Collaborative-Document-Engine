import { useParams } from 'react-router-dom'

function EditorPage() {
  const { docId } = useParams()

  return (
    <div>
      <h1>SyncDoc Document</h1>
      <p>Document ID: {docId}</p>
    </div>
  )
}

export default EditorPage