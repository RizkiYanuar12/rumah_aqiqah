'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export function useLokasiParam() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const lokasi = sp.get('lokasi') ?? ''
  const setLokasi = (value: string) => {
    const q = new URLSearchParams(sp.toString())
    if (value) q.set('lokasi', value)
    else q.delete('lokasi')
    const s = q.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }
  return [lokasi, setLokasi] as const
}
