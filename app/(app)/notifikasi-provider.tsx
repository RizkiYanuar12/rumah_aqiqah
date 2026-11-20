'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { usePathname } from 'next/navigation'
import { hitungBatchDiajukan } from '@/lib/inventory/pengajuan-badge'

type NotifikasiValue = { pendingCount: number }
const NotifikasiContext = createContext<NotifikasiValue>({ pendingCount: 0 })

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
)

export function NotifikasiProvider({
  role,
  initialCount,
  children,
}: {
  role?: string
  initialCount: number
  children: React.ReactNode
}) {
  const [pendingCount, setPendingCount] = useState(initialCount)
  const [prevInitial, setPrevInitial] = useState(initialCount)
  const isInventory = role === 'inventory'
  const pathname = usePathname()
  const isMountedRef = useRef(true)
  const fetchRef = useRef<(() => void) | null>(null)

  if (prevInitial !== initialCount) {
    setPrevInitial(initialCount)
    setPendingCount(initialCount)
  }

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!isInventory) return

    const fetchCount = async () => {
      try {
        const res = await fetch(`/api/pengajuan?s=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok || !isMountedRef.current) {
          return
        }
        const json = await res.json().catch(() => null)
        const list = Array.isArray(json?.pengajuan) ? json.pengajuan : []
        setPendingCount(hitungBatchDiajukan(list))
      } catch {}
    }

    fetchRef.current = fetchCount
    void fetchCount()

    const channel = supabase
      .channel('pengajuan-notifikasi')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengajuan' },
        () => void fetchCount(),
      )
      .subscribe()

    // Cadangan bila Realtime belum aktif di DB (tabel belum masuk publication
    // supabase_realtime): hitung ulang tiap 60 detik selama tab terlihat.
    const timer = window.setInterval(() => {
      if (!document.hidden) void fetchCount()
    }, 60_000)
    const onVisible = () => {
      if (!document.hidden) void fetchCount()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
      fetchRef.current = null
    }
  }, [isInventory])

  useEffect(() => {
    if (!isInventory) return
    void fetchRef.current?.()
  }, [pathname, isInventory])

  return (
    <NotifikasiContext.Provider value={{ pendingCount }}>
      {children}
    </NotifikasiContext.Provider>
  )
}

export function useNotifikasi() {
  return useContext(NotifikasiContext)
}
