import { LogOut } from 'lucide-react'

export default function LogoutButton() {
    return (
        <a
            href='/login'
            className='inline-flex h-9 items-center gap-1.5 rounded-lg border border-input px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-maroon'
        >
            <LogOut className='size-4' aria-hidden />
            Logout
        </a>
    )
}
