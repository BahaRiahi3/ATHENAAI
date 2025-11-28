import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { useAuth } from "@/context/auth"
import { Upload, FileText, Globe, BookOpen } from "lucide-react"
import { useNavigate } from "react-router-dom"
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

type Message = {
  id: string
  role: "user" | "assistant"
  text: string
}

type Chat = {
  id: string
  title: string
  messages: Message[]
  uploadedFiles?: UploadedFile[]
}

type UploadedFile = {
  id: string
  name: string
  size: number
  uploadedAt: string
}

const STORAGE_KEY_PREFIX = "athena_chats"

export function ChatPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const userKey = auth.user?.email ? `${STORAGE_KEY_PREFIX}_${auth.user.email}` : `${STORAGE_KEY_PREFIX}_guest`

  const [chats, setChats] = useState<Chat[]>([])
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null)
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  const [enableWebSearch, setEnableWebSearch] = useState(true)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const raw = localStorage.getItem(userKey)
    if (raw) {
      try {
        const parsed: Chat[] = JSON.parse(raw)
        setChats(parsed)
        if (parsed.length > 0) setSelectedChatId(parsed[0].id)
      } catch (e) {
        console.error("Failed to parse chats from storage", e)
      }
    } else {
      // create a default chat
      const initial: Chat = { id: String(Date.now()), title: "General", messages: [] }
      setChats([initial])
      setSelectedChatId(initial.id)
      localStorage.setItem(userKey, JSON.stringify([initial]))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chats, selectedChatId])

  const saveChats = (next: Chat[]) => {
    setChats(next)
    localStorage.setItem(userKey, JSON.stringify(next))
  }

  const createChat = (title = "New Chat") => {
    const n: Chat = { id: String(Date.now()), title, messages: [], uploadedFiles: [] }
    const next = [n, ...chats]
    saveChats(next)
    setSelectedChatId(n.id)
  }

  const deleteChat = (id: string) => {
    const next = chats.filter((c) => c.id !== id)
    saveChats(next)
    if (selectedChatId === id) setSelectedChatId(next.length > 0 ? next[0].id : null)
  }

  const renameChat = (id: string) => {
    const title = prompt("New chat title:")
    if (!title) return
    const next = chats.map((c) => (c.id === id ? { ...c, title } : c))
    saveChats(next)
  }

  const appendMessageToChat = (chatId: string, msg: Message) => {
    setChats(prevChats => {
      const next = prevChats.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, msg] } : c))
      localStorage.setItem(userKey, JSON.stringify(next))
      return next
    })
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0 || !currentChat) return

    const file = files[0]

    // Validate PDF only
    if (file.type !== 'application/pdf') {
      setUploadError('Only PDF files are allowed')
      setTimeout(() => setUploadError(null), 3000)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      setUploadError('File size must be less than 10MB')
      setTimeout(() => setUploadError(null), 3000)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    // Upload to backend
    setIsUploading(true)
    setUploadError(null)
    setUploadSuccess(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('http://localhost:8000/upload/pdf', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        setUploadError(errorData.detail || 'Upload failed')
        setTimeout(() => setUploadError(null), 3000)
        if (fileInputRef.current) fileInputRef.current.value = ''
        setIsUploading(false)
        return
      }

      const result = await response.json()

      const uploadedFile: UploadedFile = {
        id: result.session_id || String(Date.now()),
        name: result.original_filename,
        size: result.size,
        uploadedAt: result.uploaded_at
      }

      const next = chats.map((c) =>
        c.id === currentChat.id
          ? {
            ...c,
            title: result.original_filename.replace('.pdf', ''),
            uploadedFiles: [...(c.uploadedFiles || []), uploadedFile]
          }
          : c
      )
      saveChats(next)

      // Show success message
      setUploadSuccess(`✓ ${result.original_filename} uploaded successfully!`)
      setTimeout(() => setUploadSuccess(null), 3000)

      // Clear the input
      if (fileInputRef.current) fileInputRef.current.value = ''
      setUploadError(null)
    } catch (error) {
      console.error('Upload error:', error)
      setUploadError('Failed to upload file. Please try again.')
      setTimeout(() => setUploadError(null), 3000)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } finally {
      setIsUploading(false)
    }
  }


  const currentChat = chats.find((c) => c.id === selectedChatId) || null
  const hasPDF = currentChat && currentChat.uploadedFiles && currentChat.uploadedFiles.length > 0

  const sendMessage = async () => {
    if (!input.trim() || !currentChat || !hasPDF) return

    const userMsg: Message = { id: String(Date.now()), role: "user", text: input.trim() }
    appendMessageToChat(currentChat.id, userMsg)
    const query = input.trim()
    setInput("")
    setIsLoading(true)

    try {
      // Get session ID from uploaded file
      const sessionId = currentChat.uploadedFiles?.[0]?.id || 'default'

      // Send question to backend
      const formData = new FormData()
      formData.append('user_query', query)
      formData.append('session_id', sessionId)
      formData.append('enable_search', String(enableWebSearch))

      const response = await fetch('http://localhost:8000/chat/ask', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Failed to get response from LLM')
      }

      const result = await response.json()

      // Add assistant response to chat
      const assistantMsg: Message = {
        id: String(Date.now() + 1),
        role: "assistant",
        text: result.answer
      }
      appendMessageToChat(currentChat.id, assistantMsg)

    } catch (error) {
      console.error('Chat error:', error)
      const errMsg: Message = {
        id: String(Date.now() + 2),
        role: "assistant",
        text: "Sorry, I couldn't process your question. Please try again."
      }
      appendMessageToChat(currentChat.id, errMsg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-black text-white flex p-6">
      <div className="w-72 mr-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Chats</h3>
          <div className="flex gap-2">
            <Button onClick={() => createChat()} className="bg-blue-600">New</Button>
          </div>
        </div>

        <div className="space-y-2 overflow-y-auto max-h-[70vh]">
          {chats.map((c) => (
            <div
              key={c.id}
              className={`p-3 rounded-md cursor-pointer border ${c.id === selectedChatId ? "bg-blue-700 border-blue-600" : "bg-gray-900 border-gray-800"}`}
              onClick={() => setSelectedChatId(c.id)}
            >
              <div className="flex items-center justify-between">
                <div className="truncate">{c.title}</div>
                <div className="flex gap-2">
                  <button onClick={(e) => { e.stopPropagation(); renameChat(c.id) }} className="text-xs text-gray-400">Rename</button>
                  <button onClick={(e) => { e.stopPropagation(); deleteChat(c.id) }} className="text-xs text-red-500">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1">
        <Card className="bg-gray-950 border border-gray-800">
          <CardHeader className="p-6 flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl font-bold">{currentChat ? currentChat.title : "No Chat Selected"}</CardTitle>
              <p className="text-sm text-gray-400">Ask questions about your uploaded PDFs and study material.</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/flashcards')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-600 text-white hover:bg-purple-700 transition"
                title="Practice with flashcards"
              >
                <BookOpen className="w-4 h-4" />
                <span className="text-xs font-medium">Flashcards</span>
              </button>
              <button
                onClick={() => setEnableWebSearch(!enableWebSearch)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition ${enableWebSearch
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                title={enableWebSearch ? "Web search enabled" : "Web search disabled"}
              >
                <Globe className="w-4 h-4" />
                <span className="text-xs font-medium">{enableWebSearch ? 'ON' : 'OFF'}</span>
              </button>
              <div className="text-sm text-gray-400">{auth.user?.email}</div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="h-[60vh] overflow-y-auto border border-gray-800 rounded-lg p-4 bg-black/40">
              {!currentChat && (
                <div className="text-center text-gray-500 mt-12">Select or create a chat to begin.</div>
              )}

              {currentChat && !hasPDF && (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mb-4 hover:scale-110 transition-transform cursor-pointer"
                  >
                    <Upload className="w-16 h-16 text-blue-400" />
                  </button>
                  <h3 className="text-xl font-semibold text-white mb-2">Upload a PDF to get started</h3>
                  <p className="text-gray-400 max-w-md">
                    Click the upload button above to add a PDF document. Once uploaded, you can ask questions about its content.
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {currentChat?.messages.map((m) => (
                  <div key={m.id} className={m.role === "user" ? "text-right" : "text-left"}>
                    <div className={`inline-block max-w-[80%] p-3 rounded-xl ${m.role === "user" ? "bg-blue-600 text-white" : "bg-gray-900 text-gray-200"}`}>
                      {m.role === "assistant" ? (
                        <div className="prose prose-invert prose-sm max-w-none">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {m.text}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        m.text
                      )}
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Uploaded Files Display */}
            {currentChat && currentChat.uploadedFiles && currentChat.uploadedFiles.length > 0 && (
              <div className="mb-4 p-3 bg-gray-900/50 rounded-lg border border-gray-800">
                <div className="text-sm font-semibold text-gray-400 mb-2">Uploaded PDFs:</div>
                <div className="space-y-2">
                  {currentChat.uploadedFiles.map((file) => (
                    <div key={file.id} className="flex items-center gap-2 bg-gray-900 p-2 rounded-md">
                      <FileText className="w-4 h-4 text-blue-400" />
                      <span className="text-sm text-gray-300">{file.name}</span>
                      <span className="text-xs text-gray-500">({(file.size / 1024).toFixed(1)} KB)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upload Success Message */}
            {uploadSuccess && (
              <div className="mb-4 p-3 bg-green-900/20 border border-green-600 rounded-lg text-green-400 text-sm">
                {uploadSuccess}
              </div>
            )}

            {/* Upload Loading Message */}
            {isUploading && (
              <div className="mb-4 p-3 bg-blue-900/20 border border-blue-600 rounded-lg text-blue-400 text-sm">
                📤 Uploading and processing PDF... This may take a moment.
              </div>
            )}

            {/* Error Message */}
            {uploadError && (
              <div className="mb-4 p-3 bg-red-900/20 border border-red-600 rounded-lg text-red-400 text-sm">
                {uploadError}
              </div>
            )}

            <div className="mt-4 flex gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Input
                placeholder={hasPDF ? "Type a question about your PDF..." : "Upload a PDF first to start chatting..."}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendMessage() } }}
                disabled={!hasPDF}
                className="flex-1 rounded-lg bg-gray-900 border border-gray-800 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <Button onClick={sendMessage} disabled={isLoading || !currentChat || !hasPDF} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
                {isLoading ? "Thinking…" : "Send"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}



export default ChatPage
