'use client'

import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { tomorrow } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import {
    Send,
    Upload,
    FileText,
    MessageSquare,
    Trash2,
    Download,
    Bot,
    User,
    Paperclip,
    RefreshCw,
    BookOpen
} from 'lucide-react'
import React from 'react'

interface ChatMessage {
    id: string
    message: string
    response: string
    timestamp: string
    has_context: boolean
    sources?: Array<{ filename: string; chunk_id: number }>
}

interface Document {
    filename: string
    upload_time: string
    chunk_count: number
}

export default function Home() {
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [inputMessage, setInputMessage] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [documents, setDocuments] = useState<Document[]>([])
    const [sessionId, setSessionId] = useState('')
    const [isTyping, setIsTyping] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    useEffect(() => {
        scrollToBottom()
    }, [messages])

    useEffect(() => {
        loadChatHistory()
        loadDocuments()
    }, [])

    const loadChatHistory = async () => {
        try {
            const response = await axios.get('/api/chat/history')
            setMessages(response.data.chat_history || [])
            setSessionId(response.data.session_id)
        } catch (error) {
            console.error('Error loading chat history:', error)
        }
    }

    const loadDocuments = async () => {
        try {
            const response = await axios.get('/api/documents')
            setDocuments(response.data.files || [])
        } catch (error) {
            console.error('Error loading documents:', error)
        }
    }

    const sendMessage = async () => {
        if (!inputMessage.trim() || isLoading) return

        const userMessage = inputMessage.trim()
        setInputMessage('')
        setIsLoading(true)
        setIsTyping(true)

        try {
            const response = await axios.post('/api/chat', {
                message: userMessage
            })

            const newMessage: ChatMessage = {
                id: response.data.chat_id,
                message: userMessage,
                response: response.data.response,
                timestamp: new Date().toISOString(),
                has_context: response.data.has_document_context,
                sources: response.data.sources
            }

            setMessages(prev => [...prev, newMessage])

            if (response.data.has_document_context) {
                toast.success('Response generated using uploaded documents!')
            }
        } catch (error) {
            toast.error('Error sending message')
            console.error('Error:', error)
        } finally {
            setIsLoading(false)
            setIsTyping(false)
        }
    }

    const handleFileUpload = async (files: File[]) => {
        for (const file of files) {
            const formData = new FormData()
            formData.append('file', file)

            try {
                setIsLoading(true)
                const response = await axios.post('/api/upload', formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                    },
                })

                toast.success(`${file.name} uploaded successfully!`)
                loadDocuments()
            } catch (error: any) {
                toast.error(`Error uploading ${file.name}: ${error.response?.data?.error || 'Unknown error'}`)
            } finally {
                setIsLoading(false)
            }
        }
    }

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop: handleFileUpload,
        accept: {
            'application/pdf': ['.pdf'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            'text/plain': ['.txt']
        },
        multiple: true
    })

    const clearChat = async () => {
        try {
            await axios.post('/api/chat/clear')
            setMessages([])
            toast.success('Chat history cleared')
        } catch (error) {
            toast.error('Error clearing chat')
        }
    }

    const newSession = async () => {
        try {
            await axios.post('/api/session/new')
            setMessages([])
            setDocuments([])
            toast.success('New session started')
            loadChatHistory()
            loadDocuments()
        } catch (error) {
            toast.error('Error starting new session')
        }
    }

    const summarizeDocument = async (filename: string) => {
        try {
            setIsLoading(true)
            const response = await axios.post('/api/summarize', { filename })

            const summaryMessage: ChatMessage = {
                id: Date.now().toString(),
                message: `Summarize ${filename}`,
                response: `**Document Summary for ${filename}:**\n\n${response.data.summary}`,
                timestamp: new Date().toISOString(),
                has_context: true,
                sources: [{ filename, chunk_id: 0 }]
            }

            setMessages(prev => [...prev, summaryMessage])
            toast.success('Document summarized!')
        } catch (error) {
            toast.error('Error summarizing document')
        } finally {
            setIsLoading(false)
        }
    }

    const exportChat = () => {
        const chatContent = messages.map(msg =>
            `**User:** ${msg.message}\n\n**Assistant:** ${msg.response}\n\n---\n\n`
        ).join('')

        const blob = new Blob([chatContent], { type: 'text/markdown' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `chat-export-${new Date().toISOString().split('T')[0]}.md`
        a.click()
        URL.revokeObjectURL(url)
        toast.success('Chat exported!')
    }

    return (
        <div className="flex h-screen bg-gray-50">
            {/* Sidebar */}
            <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
                <div className="p-4 border-b border-gray-200">
                    <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <Bot className="w-6 h-6 text-blue-600" />
                        AI Chatbot
                    </h1>
                    <p className="text-sm text-gray-600 mt-1">RAG-powered assistant</p>
                </div>

                {/* Document Upload */}
                <div className="p-4 border-b border-gray-200">
                    <div
                        {...getRootProps()}
                        className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${isDragActive
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-300 hover:border-gray-400'
                            }`}
                    >
                        <input {...getInputProps()} />
                        <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm text-gray-600">
                            {isDragActive ? 'Drop files here' : 'Drag & drop files or click'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">PDF, DOCX, TXT</p>
                    </div>
                </div>

                {/* Documents List */}
                <div className="flex-1 overflow-y-auto">
                    <div className="p-4">
                        <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                            <FileText className="w-4 h-4" />
                            Documents ({documents.length})
                        </h3>
                        {documents.length === 0 ? (
                            <p className="text-sm text-gray-500">No documents uploaded</p>
                        ) : (
                            <div className="space-y-2">
                                {documents.map((doc, index) => (
                                    <div key={index} className="bg-gray-50 rounded-lg p-3">
                                        <div className="flex items-start justify-between">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-800 truncate">
                                                    {doc.filename.split('_').slice(1).join('_')}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {doc.chunk_count} chunks
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => summarizeDocument(doc.filename)}
                                                className="ml-2 p-1 text-blue-600 hover:bg-blue-100 rounded"
                                                title="Summarize document"
                                            >
                                                <BookOpen className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="p-4 border-t border-gray-200 space-y-2">
                    <button
                        onClick={exportChat}
                        disabled={messages.length === 0}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download className="w-4 h-4" />
                        Export Chat
                    </button>
                    <button
                        onClick={clearChat}
                        disabled={messages.length === 0}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Trash2 className="w-4 h-4" />
                        Clear Chat
                    </button>
                    <button
                        onClick={newSession}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                        <RefreshCw className="w-4 h-4" />
                        New Session
                    </button>
                </div>
            </div>
            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col">
                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
                    {messages.length === 0 ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center">
                                <Bot className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                                <h2 className="text-xl font-semibold text-gray-600 mb-2">
                                    Welcome to AI Chatbot
                                </h2>
                                <p className="text-gray-500 max-w-md">
                                    Upload documents and start chatting! I can answer questions based on your documents or provide general assistance.
                                </p>
                            </div>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <div key={msg.id} className="space-y-4">
                                {/* User Message */}
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                                        <User className="w-4 h-4 text-white" />
                                    </div>
                                    <div className="flex-1 bg-blue-50 rounded-lg p-4">
                                        <p className="text-gray-800">{msg.message}</p>
                                        <p className="text-xs text-gray-500 mt-2">
                                            {new Date(msg.timestamp).toLocaleTimeString()}
                                        </p>
                                    </div>
                                </div>

                                {/* AI Response */}
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                                        <Bot className="w-4 h-4 text-black" />
                                    </div>
                                    <div className="flex-1 bg-white rounded-lg p-4 border border-gray-200">
                                        <div className="prose prose-sm max-w-none">
                                            <ReactMarkdown
                                                components={{
                                                    code({ node, inline, className, children, ...props }: any) {
                                                        const match = /language-(\w+)/.exec(className || '')
                                                        return !inline && match ? (
                                                            <SyntaxHighlighter
                                                                style={tomorrow}
                                                                language={match[1]}
                                                                PreTag="div"
                                                                {...props}
                                                            >
                                                                {String(children).replace(/\n$/, '')}
                                                            </SyntaxHighlighter>
                                                        ) : (
                                                            <code className={className} {...props}>
                                                                {children}
                                                            </code>
                                                        )
                                                    }
                                                }}
                                            >
                                                {msg.response}
                                            </ReactMarkdown>
                                        </div>

                                        {/* Sources */}
                                        {msg.has_context && msg.sources && msg.sources.length > 0 && (
                                            <div className="mt-3 pt-3 border-t border-gray-100">
                                                <p className="text-xs text-gray-500 mb-2">Sources:</p>
                                                <div className="flex flex-wrap gap-2">
                                                    {msg.sources.map((source, idx) => (
                                                        <span
                                                            key={idx}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                                                        >
                                                            <Paperclip className="w-3 h-3" />
                                                            {source.filename.split('_').slice(1).join('_')}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <p className="text-xs text-gray-500 mt-2">
                                            {new Date(msg.timestamp).toLocaleTimeString()}
                                            {msg.has_context && (
                                                <span className="ml-2 text-green-600">• Document context used</span>
                                            )}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}

                    {/* Typing Indicator */}
                    {isTyping && (
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                                <Bot className="w-4 h-4 text-white" />
                            </div>
                            <div className="bg-white rounded-lg p-4 border border-gray-200">
                                <div className="typing-indicator">
                                    <div className="typing-dot"></div>
                                    <div className="typing-dot"></div>
                                    <div className="typing-dot"></div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-gray-200 p-4 bg-white">
                    <div className="flex items-end gap-3">
                        <div className="flex-1">
                            <textarea
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault()
                                        sendMessage()
                                    }
                                }}
                                placeholder="Ask me anything or upload documents for context..."
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                rows={1}
                                style={{ minHeight: '48px', maxHeight: '120px' }}
                                disabled={isLoading}
                            />
                        </div>
                        <button
                            onClick={sendMessage}
                            disabled={!inputMessage.trim() || isLoading}
                            className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                        >
                            {isLoading ? (
                                <RefreshCw className="w-5 h-5 animate-spin" />
                            ) : (
                                <Send className="w-5 h-5" />
                            )}
                        </button>
                    </div>

                    {documents.length > 0 && (
                        <p className="text-xs text-gray-500 mt-2">
                            💡 I have access to {documents.length} document(s) and can answer questions based on their content.
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}