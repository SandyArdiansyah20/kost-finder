import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ChatRoom from '../components/ChatRoom'

export default function Messages() {
    const location = useLocation()
    const initialConvId = location.state?.conversationId || null

    const [currentUserId, setCurrentUserId] = useState(null)
    const [conversations, setConversations] = useState([])
    const [selectedConv, setSelectedConv] = useState(null)
    const [loading, setLoading] = useState(true)

    const loadConversations = async (userId) => {
        const { data } = await supabase
            .from('conversations')
            .select('*, listings(id, title), profiles:owner_id(full_name, phone)')
            .eq('seeker_id', userId)
            .order('updated_at', { ascending: false })

        const list = data ?? []
        setConversations(list)

        setSelectedConv((prev) => {
            // Prioritaskan room yang dikirim dari halaman ListingDetail jika baru dibuka
            if (!prev && initialConvId) {
                const target = list.find((c) => c.id === initialConvId)
                if (target) return target
            }
            if (!prev && list.length > 0) return list[0]
            return list.find((c) => c.id === prev?.id) || list[0] || null
        })
        setLoading(false)
    }

    useEffect(() => {
        let channel

        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            setCurrentUserId(user.id)
            await loadConversations(user.id)

            // Dengarkan update daftar percakapan secara realtime
            channel = supabase
                .channel(`seeker-inbox-${user.id}`)
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'conversations',
                        filter: `seeker_id=eq.${user.id}`,
                    },
                    () => {
                        loadConversations(user.id)
                    }
                )
                .subscribe()
        }

        init()

        return () => {
            if (channel) supabase.removeChannel(channel)
        }
    }, [])

    if (loading) return <p className="text-slate-500">Memuat…</p>

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-extrabold">Pesan saya</h1>

            {conversations.length === 0 ? (
                <p className="text-slate-500">
                    Belum ada percakapan. Kamu bisa mulai bertanya langsung dari halaman detail kos.
                </p>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {/* Kolom Kiri: Daftar Pemilik Kost yang Dihubungi */}
                    <div className="space-y-2 md:col-span-1">
                        {conversations.map((conv) => {
                            const isSelected = selectedConv?.id === conv.id
                            return (
                                <button
                                    key={conv.id}
                                    onClick={() => setSelectedConv(conv)}
                                    className={`w-full rounded-xl p-4 text-left transition shadow-sm border ${isSelected
                                            ? 'border-pine bg-pine/5'
                                            : 'border-slate-100 bg-white hover:bg-slate-50'
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="font-bold text-slate-800 truncate">
                                            {conv.profiles?.full_name || 'Pemilik Kost'}
                                        </p>
                                        <span className="shrink-0 text-[11px] text-slate-400">
                                            {new Date(conv.updated_at).toLocaleDateString('id-ID', {
                                                day: 'numeric',
                                                month: 'short',
                                            })}
                                        </span>
                                    </div>

                                    <p className="mt-0.5 text-xs font-medium text-pine truncate">
                                        Kost: {conv.listings?.title}
                                    </p>

                                    <p className="mt-1.5 text-sm text-slate-500 truncate">
                                        {conv.last_message || 'Belum ada pesan'}
                                    </p>
                                </button>
                            )
                        })}
                    </div>

                    {/* Kolom Kanan: Ruang Obrolan Aktif */}
                    <div className="md:col-span-2">
                        {selectedConv ? (
                            <ChatRoom
                                conversation={selectedConv}
                                currentUserId={currentUserId}
                                counterpartName={selectedConv.profiles?.full_name}
                            />
                        ) : (
                            <div className="flex h-[540px] items-center justify-center rounded-xl bg-white text-sm text-slate-400 shadow-sm">
                                Pilih percakapan di sebelah kiri untuk melihat balasan.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}