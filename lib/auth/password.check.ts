// Jalankan: node lib/auth/password.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { validasiPassword } from './password.ts'

assert.match(validasiPassword('Aqi1!') ?? '', /minimal 8/)
assert.match(validasiPassword('aqiqah!!') ?? '', /angka/)
assert.match(validasiPassword('Aqiqah12') ?? '', /simbol/)
assert.equal(validasiPassword('Aqiqah1!'), null)

console.log('password self-check ok')
