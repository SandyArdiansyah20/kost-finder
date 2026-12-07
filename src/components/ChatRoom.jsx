import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function ChatRoom({ conversation, currentUserId, counterpartName }) {
    const [messages, setMessages] = useState([])
    const [newMessage, setNewMessage] = useState('')
    const [loading, setLoading] = useState(true)
    const [sending, setSending] = useState(false)
    const bottomRef = useRef(null)

    // 1. Ambil riwayat pesan & tandai pesan lawan bicara sebagai sudah dibaca
    useEffect(() => {
        if (!conversation?.id || !currentUserId) return

        let isMounted = true
        setLoading(true)

        const fetchMessages = async () => {
            const { data } = await supabase
                .from('messages')
                .select('*')
                .eq('conversation_id', conversation.id)
                .order('created_at', { ascending: true })

            if (isMounted) {
                setMessages(data ?? [])
                setLoading(false)
            }

            // Tandai pesan dari lawan bicara sebagai sudah dibaca
            await supabase
                .from('messages')
                .update({ is_read: true })
                .eq('conversation_id', conversation.id)
                .neq('sender_id', currentUserId)
                .eq('is_read', false)
        }

        fetchMessages()

        // 2. Dengarkan pesan baru secara REALTIME via WebSocket
        const channel = supabase
            .channel(`room-${conversation.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `conversation_id=eq.${conversation.id}`,
                },
                (payload) => {
                    const incoming = payload.new
                    setMessages((prev) => {
                        // Cegah duplikasi jika pesan sudah masuk ke state
                        if (prev.some((m) => m.id === incoming.id)) return prev
                        return [...prev, incoming]
                    })

                    // Jika pesan datang dari lawan bicara saat room sedang dibuka, langsung tandai terbaca
                    if (incoming.sender_id !== currentUserId) {
                        supabase
                            .from('messages')
                            .update({ is_read: true })
                            .eq('id', incoming.id)
                    }
                }
            )
            .subscribe()

        // Cleanup subscription saat pindah room atau menutup halaman
        return () => {
            isMounted = false
            supabase.removeChannel(channel)
        }
    }, [conversation?.id, currentUserId])

    // 3. Auto-scroll ke pesan paling bawah setiap kali ada pesan baru
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    // 4. Fungsi kirim pesan
    const handleSend = async (e) => {
        e.preventDefault()
        const trimmed = newMessage.trim()
        if (!trimmed || sending) return

        setSending(true)
        setNewMessage('')

        const { error } = await supabase.from('messages').insert({
            conversation_id: conversation.id,
            sender_id: currentUserId,
            content: trimmed,
        })

        if (error) {
            alert('Gagal mengirim pesan: ' + error.message)
            setNewMessage(trimmed) // Kembalikan teks jika gagal
        }
        setSending(false)
    }

    return (
        <div className="flex h-[540px] flex-col rounded-xl bg-white shadow-sm border border-slate-100">
            {/* Header Chat */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div>
                    <h2 className="font-bold text-slate-800">{counterpartName || 'Pengguna'}</h2>
                    {conversation.listings && (
                        <p className="text-xs text-slate-500">
                            Kost:{' '}
                            <Link
                                to={`/kos/${conversation.listings.id}`}
                                className="font-semibold text-pine hover:underline"
                            >
                                {conversation.listings.title}
                            </Link>
                        </p>
                    )}
                </div>
            </div>

            {/* Area Bubble Chat */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
                {loading ? (
                    <p className="text-center text-sm text-slate-400">Memuat percakapan…</p>
                ) : messages.length === 0 ? (
                    <p className="text-center text-sm text-slate-400">Belum ada pesan di obrolan ini.</p>
                ) : (
                    messages.map((msg) => {
                        const isMine = msg.sender_id === currentUserId
                        return (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                            >
                                <div
                                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${isMine
                                            ? 'rounded-br-sm bg-pine text-white'
                                            : 'rounded-bl-sm bg-white text-slate-800 border border-slate-100'
                                        }`}
                                >
                                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                                </div>
                                <span className="mt-1 px-1 text-[11px] text-slate-400">
                                    {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </span>
                            </div>
                        )
                    })
                )}
                <div ref={bottomRef} />
            </div>

            {/* Form Input Balasan */}
            <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-100 p-3">
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Tulis balasan pesan…"
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-pine focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={sending || !newMessage.trim()}
                    className="rounded-xl bg-pine px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                    {sending ? 'Mengirim…' : 'Kirim'}
                </button>
            </form>
        </div>
    )
}