import { redirect } from 'next/navigation'
import { HOME_BY_ROLE } from '@/lib/auth/access'
import { createClient } from '@/lib/supabase/server'

export default async function HomePage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims

  if (!claims) redirect('/login')

  const role = claims.app_metadata?.role as string | undefined
  const home = role ? HOME_BY_ROLE[role] : undefined

  if (!home) redirect('/forbidden')
  redirect(home)
}
