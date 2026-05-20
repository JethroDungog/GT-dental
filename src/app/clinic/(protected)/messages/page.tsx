'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Send, MessageCircle } from 'lucide-react'
import { format } from 'date-fns'

type Message = {
  id: string
  content: string
  sender_type: 'customer' | 'staff'
  created_at: string
  is_read: boolean
  customer_id: string
}

type Thread = {
  customer_id: string
  customer_name: string
  last_message: string
  last_time: string
  unread: number
}

export default function ClinicMessagesPage() {
  const supabase = createClient()
  const [threads, setThreads] = useState<Thread[]>([])
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [staffId, setStaffId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const loadThreads = useCallback(async () => {
    // Basic aggregation for UI
    const { data: profiles } = await supabase.from('customer_profiles').select('id, full_name')
    const { data: msgs } = await supabase.from('messages').select('*').order('created_at', { ascending: false })
    
    if (!profiles || !msgs) {
      setLoading(false)
      return
    }

    const tMap = new Map<string, Thread>()
    msgs.forEach((m) => {
      if (!tMap.has(m.customer_id)) {
        const p = profiles.find((pr) => pr.id === m.customer_id)
        tMap.set(m.customer_id, {
          customer_id: m.customer_id,
          customer_name: p?.full_name || 'Unknown Patient',
          last_message: m.content,
          last_time: m.created_at,
          unread: 0
        })
      }
      if (m.sender_type === 'customer' && !m.is_read) {
        const t = tMap.get(m.customer_id)!
        t.unread += 1
      }
    })

    setThreads(Array.from(tMap.values()))
    setLoading(false)
  }, [supabase])

  const markAsRead = useCallback(async (customerId: string) => {
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('customer_id', customerId)
      .eq('sender_type', 'customer')
      .eq('is_read', false)
    
    // Update local thread state
    setThreads(prev => prev.map(t => t.customer_id === customerId ? { ...t, unread: 0 } : t))
  }, [supabase])

  const activeCustomerIdRef = useRef<string | null>(null)
  useEffect(() => {
    activeCustomerIdRef.current = activeCustomerId
  }, [activeCustomerId])

  useEffect(() => {
    let isMounted = true
    let channel: ReturnType<typeof supabase.channel> | null = null

    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !isMounted) return
      setStaffId(user.id)
      loadThreads()

      const subChannel = supabase
        .channel('staff-messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
          const msg = payload.new as Message
          if (msg.sender_type === 'customer') {
            loadThreads() // Refresh thread list to show new message/unread count
          }
          if (activeCustomerIdRef.current === msg.customer_id) {
            setMessages((prev) => [...prev, msg])
            if (msg.sender_type === 'customer') markAsRead(msg.customer_id)
          }
        })
        .subscribe()

      if (!isMounted) {
        supabase.removeChannel(subChannel)
      } else {
        channel = subChannel
      }
    }
    init()

    return () => {
      isMounted = false
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [loadThreads, markAsRead, supabase])

  async function selectThread(customerId: string) {
    setActiveCustomerId(customerId)
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: true })
    setMessages(data || [])
    markAsRead(customerId)
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    if (!newMessage.trim() || !staffId || !activeCustomerId) return
    setSending(true)

    const { error } = await supabase.from('messages').insert({
      customer_id: activeCustomerId,
      sender_id: staffId,
      sender_type: 'staff',
      content: newMessage.trim(),
    })

    if (error) toast.error('Failed to send message.')
    else setNewMessage('')
    setSending(false)
  }

  return (
    <div className="flex h-[calc(100vh-80px)] glass-card overflow-hidden animate-fade-in">
      {/* Sidebar Threads */}
      <div className="w-80 border-r border-[var(--border-subtle)] flex flex-col">
        <div className="p-4 border-b border-[var(--border-subtle)]">
          <h2 className="font-bold text-lg">Inbox</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center p-8"><div className="spinner"/></div>
          ) : threads.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">No messages yet.</div>
          ) : (
            threads.map((t) => (
              <button
                key={t.customer_id}
                onClick={() => selectThread(t.customer_id)}
                className={`w-full text-left p-4 flex gap-3 transition-colors ${
                  activeCustomerId === t.customer_id ? 'bg-blue-600/10' : 'hover:bg-white/5'
                }`}
                style={{ borderBottom: '1px solid var(--border-subtle)' }}
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center shrink-0 text-white font-bold text-sm">
                  {t.customer_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <p className={`text-sm truncate ${t.unread > 0 ? 'font-bold text-white' : 'font-medium'}`}>
                      {t.customer_name}
                    </p>
                    <span className="text-[10px] text-slate-500">
                      {format(new Date(t.last_time), 'MMM d')}
                    </span>
                  </div>
                  <p className={`text-xs truncate ${t.unread > 0 ? 'text-slate-300 font-medium' : 'text-slate-500'}`}>
                    {t.last_message}
                  </p>
                </div>
                {t.unread > 0 && (
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0 self-center" />
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {!activeCustomerId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
            <MessageCircle size={48} className="mb-4 opacity-50" />
            <p>Select a conversation to start messaging</p>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center text-sm font-bold text-white">
                {threads.find(t => t.customer_id === activeCustomerId)?.customer_name.charAt(0)}
              </div>
              <h3 className="font-bold">{threads.find(t => t.customer_id === activeCustomerId)?.customer_name}</h3>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg, i) => {
                const isStaff = msg.sender_type === 'staff'
                const showDate =
                  i === 0 ||
                  new Date(msg.created_at).toDateString() !==
                  new Date(messages[i - 1].created_at).toDateString()

                return (
                  <div key={msg.id}>
                    {showDate && (
                      <div className="text-center my-3">
                        <span className="text-xs text-slate-600 px-3 py-1 rounded-full"
                          style={{ background: 'rgba(255,255,255,0.05)' }}>
                          {format(new Date(msg.created_at), 'MMMM d, yyyy')}
                        </span>
                      </div>
                    )}
                    <div className={`flex ${isStaff ? 'justify-end' : 'justify-start'}`}>
                      <div className="max-w-[70%]">
                        <div
                          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                            isStaff ? 'rounded-tr-sm bg-blue-600 text-white' : 'rounded-tl-sm bg-slate-800/80 text-white border border-[var(--border-subtle)]'
                          }`}
                        >
                          {msg.content}
                        </div>
                        <p className={`text-xs text-slate-600 mt-1 ${isStaff ? 'text-right' : 'text-left'}`}>
                          {format(new Date(msg.created_at), 'h:mm a')}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--surface-0)]">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder="Type a reply..."
                  className="input-field flex-1 bg-[rgba(255,255,255,0.02)]"
                  disabled={sending}
                />
                <button
                  onClick={sendMessage}
                  disabled={!newMessage.trim() || sending}
                  className="btn-primary px-4"
                >
                  {sending ? <span className="spinner" /> : <Send size={18} />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
