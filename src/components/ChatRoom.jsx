import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function formatChatDateLabel(dateString) {
    const msgDate = new Date(dateString)
    const today = new Date()
    const startOfMsg = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate())
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())

    const diffDays = Math.round((startOfToday - startOfMsg) / (1000 * 60 * 60 * 24))

    // Logika selisih hari
    if (diffDays === 0) return 'Hari Ini'
    if (diffDays === 1) return 'Kemarin'
    if (diffDays >= 2 && diffDays <= 6) {
        return msgDate.toLocaleDateString('id-ID', { weekday: 'long' })
    }

    // Lebih dari 1 minggu: format dd/mm/yyyy
    const day = String(msgDate.getDate()).padStart(2, '0')
    const month = String(msgDate.getMonth() + 1).padStart(2, '0')
    const year = msgDate.getFullYear()
    return `${day}/${month}/${year}`
}

function isDifferentDay(dateA, dateB) {
    if (!dateA || !dateB) return true
    const a = new Date(dateA)
    const b = new Date(dateB)
    return (
        a.getFullYear() !== b.getFullYear() ||
        a.getMonth() !== b.getMonth() ||
        a.getDate() !== b.getDate()
    )
}

export default function ChatRoom({ conversation, currentUserId, counterpartName }) {
    const [messages, setMessages] = useState([])
    const [newMessage, setNewMessage] = useState('')
    const [loading, setLoading] = useState(true)
    const [sending, setSending] = useState(false)
    const chatContainerRef = useRef(null)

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
        const container = chatContainerRef.current
        if (container) {
            container.scrollTop = container.scrollHeight
        }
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
            <div ref={chatContainerRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
                {loading ? (
                    <p className="text-center text-sm text-slate-400">Memuat percakapan…</p>
                ) : messages.length === 0 ? (
                    <p className="text-center text-sm text-slate-400">Belum ada pesan di obrolan ini.</p>
                ) : (
                    messages.map((msg, index) => {
                        const isMine = msg.sender_id === currentUserId
                        const prevMsg = messages[index - 1]
                        const showDateDivider = isDifferentDay(msg.created_at, prevMsg?.created_at)

                        return (
                            <div key={msg.id} className="space-y-3">
                                {/* Pemisah Tanggal ala WhatsApp */}
                                {showDateDivider && (
                                    <div className="my-2 flex justify-center">
                                        <span className="rounded-full bg-slate-200/80 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-2xs">
                                            {formatChatDateLabel(msg.created_at)}
                                        </span>
                                    </div>
                                )}

                                {/* Bubble Chat */}
                                <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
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
                            </div>
                        )
                    })
                )}
            </div>

            {/* Form Input Balasan */}
            <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-100 p-3">
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Tulis Pesan"
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-pine focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={sending || !newMessage.trim()}
                    aria-label="Kirim pesan"
                    title="Kirim pesan"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine text-white transition hover:opacity-90"
                >
                    {sending ? (
                        <svg
                            className="h-5 w-5 animate-spin"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="3"
                            />
                            <path
                                d="M12 2a10 10 0 0 1 10 10"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="h-5 w-5 -rotate-45 translate-x-0.5 -translate-y-0.5"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                        </svg>
                    )}
                </button>
            </form>
        </div>
    )
}