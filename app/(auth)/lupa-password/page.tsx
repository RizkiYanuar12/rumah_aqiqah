'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ArrowLeft, Loader2, TriangleAlert } from 'lucide-react'

function LupaForm() {
  const supabase = createClient()
  const sp = useSearchParams()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [terkirim, setTerkirim] = useState(false)
  const [error, setError] = useState('')
  const [logoOk, setLogoOk] = useState(true)
  const pesanError =
    error || (sp.get('error') === 'link' ? 'Tautan reset tidak valid atau kedaluwarsa. Minta tautan baru.' : '')

  async function kirim(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/confirm`,
    })
    setLoading(false)
    if (err) {
      setError(
        err.status === 429 || err.code === 'over_email_send_rate_limit'
          ? 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum meminta tautan lagi.'
          : err.code === 'email_address_not_authorized'
            ? 'Email ini belum diizinkan menerima tautan. Hubungi admin.'
            : err.code === 'email_address_invalid'
              ? 'Format email tidak valid.'
              : 'Gagal mengirim tautan. Coba lagi beberapa saat.',
      )
      return
    }
    setTerkirim(true)
  }

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-maroon text-white">
      <header className="z-10 flex items-center justify-between px-6 pt-5 sm:px-10">
        <div className="flex h-9 items-center rounded-full bg-white px-2">
          {logoOk ? (
            <Image
              src="/logo.png"
              alt="Rumah Aqiqah"
              width={120}
              height={36}
              className="h-7 w-auto object-contain"
              onError={() => setLogoOk(false)}
              priority
            />
          ) : (
            <span className="px-2 text-sm font-bold tracking-tight text-maroon">rumah aqiqah</span>
          )}
        </div>
        <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-medium tracking-widest text-white/80">
          ID
        </span>
      </header>

      <main className="z-10 mx-auto flex w-full max-w-xs flex-1 flex-col items-center justify-center pb-40">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-white p-2">
          {logoOk ? (
            <Image
              src="/logo.png"
              alt=""
              aria-hidden
              width={160}
              height={160}
              className="h-full w-full object-contain"
              priority
            />
          ) : (
            <span className="text-3xl font-bold text-maroon">RA</span>
          )}
        </div>
        <h1 className="text-3xl font-light tracking-wide">Lupa kata sandi</h1>
        <p className="mt-3 text-center text-sm text-white/70">
          Masukkan email akun Anda. Kami kirim tautan untuk mengatur ulang kata sandi.
        </p>

        {terkirim ? (
          <p className="mt-8 w-full rounded-2xl border border-emas/40 bg-black/30 px-4 py-3 text-center text-sm text-[#f5d67b]">
            Jika email terdaftar, tautan reset sudah dikirim. Periksa inbox dan folder spam.
          </p>
        ) : (
          <form onSubmit={kirim} className="mt-8 grid w-full gap-3">
            {pesanError && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-emas/40 bg-black/30 px-4 py-2.5 text-sm text-[#f5d67b]"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {pesanError}
              </p>
            )}
            <label htmlFor="email" className="sr-only">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="h-11 w-full rounded-full bg-white/15 px-5 text-sm text-white outline-none placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-emas"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emas text-sm font-bold text-maroon transition hover:bg-emas-hover disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? 'Mengirim…' : 'Kirim tautan reset'}
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"
        >
          <ArrowLeft className="size-4" /> Kembali ke halaman masuk
        </Link>
      </main>

      {/* Dekorasi gelombang, aria-hidden: bukan konten. */}
      <svg
        aria-hidden
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full sm:h-56"
      >
        <path d="M0,110 C240,50 480,170 720,120 C960,70 1200,140 1440,90 L1440,220 L0,220 Z" fill="#a34a1f" opacity="0.9" />
        <path d="M0,140 C260,90 520,180 780,140 C1040,100 1240,160 1440,130 L1440,220 L0,220 Z" fill="var(--brand)" />
        <path d="M0,180 C280,140 560,200 820,175 C1080,150 1260,185 1440,170 L1440,220 L0,220 Z" fill="#f7f1e6" />
      </svg>

      <footer className="relative z-10 flex items-end justify-between bg-[#f7f1e6] px-6 pt-3 pb-5 text-[11px] text-maroon/80 sm:px-10">
        <span className="font-semibold">Rumah Aqiqah</span>
        <span className="hidden opacity-70 sm:block">RAMS · Sistem internal</span>
        <span className="opacity-70">Butuh bantuan? Hubungi admin</span>
      </footer>
    </div>
  )
}

export default function LupaPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-maroon" />}>
      <LupaForm />
    </Suspense>
  )
}
