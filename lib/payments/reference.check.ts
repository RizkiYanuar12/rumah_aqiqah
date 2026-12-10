import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { buatReferenceGateway } from './reference.ts'

const a = buatReferenceGateway(25)
const b = buatReferenceGateway(25)

assert.match(a, /^RAQ25[0-9A-F]{8}$/)
assert.ok(a.length < 40)
assert.notEqual(a, b)
assert.match(buatReferenceGateway('123'), /^RAQ123[0-9A-F]{8}$/)

console.log('reference self-check ok')
