'use client'

import { useEffect, useRef, useState } from 'react'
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
}

export default function MessagesPage() {
  const supabase = createClient()
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [customerId, setCustomerId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let isMounted = true
    let channel: ReturnType<typeof supabase.channel> | null = null

    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !isMounted) return
      setCustomerId(user.id)

      // Load messages
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: true })

      if (!isMounted) return
      setMessages(data || [])
      setLoading(false)

      // Mark staff messages as read
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('customer_id', user.id)
        .eq('sender_type', 'staff')
        .eq('is_read', false)

      // Real-time subscription
      const subChannel = supabase
        .channel(`customer-messages-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `customer_id=eq.${user.id}`,
          },
          (payload) => {
            setMessages((prev) => [...prev, payload.new as Message])
          }
        )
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
  }, [supabase])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    if (!newMessage.trim() || !customerId) return
    setSending(true)

    const { error } = await supabase.from('messages').insert({
      customer_id: customerId,
      sender_id: customerId,
      sender_type: 'customer',
      content: newMessage.trim(),
    })

    if (error) {
      toast.error('Failed to send message.')
    } else {
      setNewMessage('')
    }
    setSending(false)
  }

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Messages</h1>
        <p className="text-slate-400 mt-1">Chat directly with our clinic team.</p>
      </div>

      <div className="glass-card flex flex-col" style={{ height: 'calc(100vh - 240px)', minHeight: '500px' }}>
        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading && (
            <div className="flex items-center justify-center h-full">
              <div className="spinner" />
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <MessageCircle size={40} className="text-slate-700 mb-4" />
              <p className="text-slate-500 font-medium">No messages yet</p>
              <p className="text-sm text-slate-600 mt-1">Send us a message and we&apos;ll reply as soon as possible.</p>
            </div>
          )}

          {messages.map((msg, i) => {
            const isCustomer = msg.sender_type === 'customer'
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
                <div className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[75%]">
                    {!isCustomer && (
                      <p className="text-xs text-slate-500 mb-1 ml-1">GT Dental Clinic</p>
                    )}
                    <div
                      className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        isCustomer
                          ? 'rounded-tr-sm'
                          : 'rounded-tl-sm'
                      }`}
                      style={{
                        background: isCustomer
                          ? 'linear-gradient(135deg, rgb(37,99,235), rgb(29,78,216))'
                          : 'rgba(255,255,255,0.07)',
                        border: isCustomer ? 'none' : '1px solid var(--border-subtle)',
                        color: isCustomer ? 'white' : 'var(--text-primary)',
                      }}
                    >
                      {msg.content}
                    </div>
                    <p className={`text-xs text-slate-600 mt-1 ${isCustomer ? 'text-right' : 'text-left'} ml-1 mr-1`}>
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
        <div className="p-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div className="flex gap-3">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
              placeholder="Type your message..."
              className="input-field flex-1"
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
          <p className="text-xs text-slate-600 mt-2">Press Enter to send. We typically reply within a few hours.</p>
        </div>
      </div>
    </div>
  )
}
