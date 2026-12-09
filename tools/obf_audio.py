#!/usr/bin/env python3
"""Pack sound clips whose licence asks that they can't be lifted out of the game as plain files (Pixabay's: the hostage voices and
the club music, from You Can't Hide) into obfuscated .blx: b'BLX1' + uint32 length + the bytes XORed with a xorshift32 key stream
(You Can't Hide's format). js/game/wle/audio.js unpacks them. Obfuscation, not encryption.
  python3 tools/obf_audio.py in.mp3 out.blx"""
import struct, sys
SEED = 0x9E3779B9
def stream(n):
    x, out = SEED, bytearray(n)
    for i in range(n):
        x ^= (x << 13) & 0xFFFFFFFF; x ^= x >> 17; x ^= (x << 5) & 0xFFFFFFFF; out[i] = x & 0xFF
    return out
if __name__ == '__main__':
    data = open(sys.argv[1], 'rb').read(); k = stream(len(data))
    open(sys.argv[2], 'wb').write(b'BLX1' + struct.pack('<I', len(data)) + bytes(a ^ b for a, b in zip(data, k)))
