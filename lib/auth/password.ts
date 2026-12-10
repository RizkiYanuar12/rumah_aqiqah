export const PASSWORD_MIN = 8

// Aturan kata sandi RAMS: minimal 8 karakter, mengandung angka dan simbol.
export function validasiPassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Kata sandi minimal ${PASSWORD_MIN} karakter`
  if (!/\d/.test(password)) return 'Kata sandi harus mengandung angka'
  if (!/[^A-Za-z0-9]/.test(password)) return 'Kata sandi harus mengandung simbol'
  return null
}
