// MD5 for the WBI signature. Input is UTF-8 encoded; output is lowercase hex.

// per-round shift amounts, each row repeated 4 times
const S = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]]
    .flatMap(row => [...row, ...row, ...row, ...row])
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0)

const rotl = (x: number, c: number) => (x << c) | (x >>> (32 - c))

export function md5(input: string): string {
    const bytes = new TextEncoder().encode(input)
    const len = bytes.length
    const words = new Int32Array((((len + 8) >>> 6) + 1) * 16)
    for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8)
    words[len >> 2] |= 0x80 << ((len % 4) * 8)
    words[words.length - 2] = len * 8
    words[words.length - 1] = Math.floor(len / 0x20000000)

    let a0 = 0x67452301
    let b0 = 0xEFCDAB89 | 0
    let c0 = 0x98BADCFE | 0
    let d0 = 0x10325476
    for (let blk = 0; blk < words.length; blk += 16) {
        let a = a0
        let b = b0
        let c = c0
        let d = d0
        for (let i = 0; i < 64; i++) {
            let f: number
            let g: number
            if (i < 16) {
                f = (b & c) | (~b & d)
                g = i
            }
            else if (i < 32) {
                f = (d & b) | (~d & c)
                g = (5 * i + 1) % 16
            }
            else if (i < 48) {
                f = b ^ c ^ d
                g = (3 * i + 5) % 16
            }
            else {
                f = c ^ (b | ~d)
                g = (7 * i) % 16
            }
            const next = d
            d = c
            c = b
            b = (b + rotl((a + f + K[i] + words[blk + g]) | 0, S[i])) | 0
            a = next
        }
        a0 = (a0 + a) | 0
        b0 = (b0 + b) | 0
        c0 = (c0 + c) | 0
        d0 = (d0 + d) | 0
    }

    let hex = ''
    for (const v of [a0, b0, c0, d0]) {
        for (let i = 0; i < 4; i++) hex += ((v >>> (i * 8)) & 0xFF).toString(16).padStart(2, '0')
    }
    return hex
}
