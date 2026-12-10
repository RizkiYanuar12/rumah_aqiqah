'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { usePathname } from 'next/navigation'
import { hitungBatchDiajukan, hitungBatchDikirim } from '@/lib/inventory/pengajuan-badge'

type NotifikasiValue = {
  pendingCount: number
  kirimCount: number
  lowStockCount: number
  paymentNotifCount: number
}
const NotifikasiContext = createContext<NotifikasiValue>({
  pendingCount: 0,
  kirimCount: 0,
  lowStockCount: 0,
  paymentNotifCount: 0,
})

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
)

export function NotifikasiProvider({
  role,
  initialCount,
  initialKirimCount,
  initialLowStockCount,
  initialPaymentNotifCount,
  children,
}: {
  role?: string
  initialCount: number
  initialKirimCount: number
  initialLowStockCount: number
  initialPaymentNotifCount: number
  children: React.ReactNode
}) {
  const [pendingCount, setPendingCount] = useState(initialCount)
  const [prevInitial, setPrevInitial] = useState(initialCount)
  const [kirimCount, setKirimCount] = useState(initialKirimCount)
  const [prevKirimInitial, setPrevKirimInitial] = useState(initialKirimCount)
  const [lowStockCount, setLowStockCount] = useState(initialLowStockCount)
  const [prevLowInitial, setPrevLowInitial] = useState(initialLowStockCount)
  const [paymentNotifCount, setPaymentNotifCount] = useState(initialPaymentNotifCount)
  const [prevPaymentInitial, setPrevPaymentInitial] = useState(initialPaymentNotifCount)
  const isInventory = role === 'inventory'
  const isCabang = role === 'cso' || role === 'branch_manager'
  const isPengajuan = isInventory || isCabang
  const isFinance = role === 'finance'
  const pathname = usePathname()
  const isMountedRef = useRef(true)
  const fetchRef = useRef<(() => void) | null>(null)

  if (prevInitial !== initialCount) {
    setPrevInitial(initialCount)
    setPendingCount(initialCount)
  }
  if (prevKirimInitial !== initialKirimCount) {
    setPrevKirimInitial(initialKirimCount)
    setKirimCount(initialKirimCount)
  }
  if (prevLowInitial !== initialLowStockCount) {
    setPrevLowInitial(initialLowStockCount)
    setLowStockCount(initialLowStockCount)
  }
  if (prevPaymentInitial !== initialPaymentNotifCount) {
    setPrevPaymentInitial(initialPaymentNotifCount)
    setPaymentNotifCount(initialPaymentNotifCount)
  }

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!isPengajuan) return

    const fetchCounts = async () => {
      try {
        const [resPengajuan, resPeringatan] = await Promise.all([
          fetch(`/api/pengajuan?s=${Date.now()}`, { cache: 'no-store' }),
          isInventory ? fetch(`/api/inventory/peringatan?s=${Date.now()}`, { cache: 'no-store' }) : Promise.resolve(null),
        ])
        if (!isMountedRef.current) return
        if (resPengajuan.ok) {
          const json = await resPengajuan.json().catch(() => null)
          const list = Array.isArray(json?.pengajuan) ? json.pengajuan : []
          if (isInventory) setPendingCount(hitungBatchDiajukan(list))
          setKirimCount(hitungBatchDikirim(list))
        }
        if (isInventory && resPeringatan?.ok) {
          const json = await resPeringatan.json().catch(() => null)
          const n = Number(json?.count)
          if (Number.isFinite(n)) setLowStockCount(n)
        }
      } catch {}
    }

    fetchRef.current = fetchCounts
    void fetchCounts()

    const channelPengajuan = supabase
      .channel('pengajuan-notifikasi')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengajuan' },
        () => void fetchCounts(),
      )
      .subscribe()
    const channelStok = isInventory
      ? supabase
          .channel('stok-menipis')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'stock_lokasi' },
            () => void fetchCounts(),
          )
          .subscribe()
      : null

    // Cadangan bila Realtime belum aktif di DB (tabel belum masuk publication
    // supabase_realtime): hitung ulang tiap 60 detik selama tab terlihat.
    const timer = window.setInterval(() => {
      if (!document.hidden) void fetchCounts()
    }, 60_000)
    const onVisible = () => {
      if (!document.hidden) void fetchCounts()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channelPengajuan)
      if (channelStok) supabase.removeChannel(channelStok)
      fetchRef.current = null
    }
  }, [isInventory, isPengajuan])

  useEffect(() => {
    if (!isPengajuan) return
    void fetchRef.current?.()
  }, [pathname, isPengajuan])

  useEffect(() => {
    if (!isFinance) return

    const fetchNotif = async () => {
      try {
        const res = await fetch(`/api/pembayaran/notifikasi?s=${Date.now()}`, { cache: 'no-store' })
        if (!isMountedRef.current || !res.ok) return
        const json = await res.json().catch(() => null)
        const n = Number(json?.count)
        if (Number.isFinite(n)) setPaymentNotifCount(n)
      } catch {}
    }

    void fetchNotif()
    const timer = window.setInterval(() => {
      if (!document.hidden) void fetchNotif()
    }, 60_000)
    const onVisible = () => {
      if (!document.hidden) void fetchNotif()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isFinance, pathname])

  return (
    <NotifikasiContext.Provider value={{ pendingCount, kirimCount, lowStockCount, paymentNotifCount }}>
      {children}
    </NotifikasiContext.Provider>
  )
}

export function useNotifikasi() {
  return useContext(NotifikasiContext)
}
