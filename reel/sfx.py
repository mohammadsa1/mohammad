"""Soft SFX track from cues.json (no whooshes/booms). Usage: python3 sfx.py cues.json out.wav"""
import json, sys, wave, os
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)


def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.
    for i, v in enumerate(x):
        s = (1 - a) * v + a * s; y[i] = s
    return y


def tone(f, dur, decay, partials=((1, 1.),)):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for r, g in partials: y += g * np.sin(2 * np.pi * f * r * t)
    return y * np.exp(-t / decay) * np.minimum(1, t / .003)


def marimba(f, g=1.):
    return g * mix((0, tone(f, .7, .22)), (0, .25 * tone(f * 4, .2, .04)), (0, .08 * tone(f * 9.9, .08, .012)))


def bell(f, g=1.):
    return g * lp(tone(f, 1.6, .45, ((1, 1), (2.01, .35), (3.0, .12), (4.2, .06))), 6000)


def mix(*parts):
    n = max(len(p) for _, p in parts); y = np.zeros(n + int(.2 * SR))
    for off, p in parts: o = int(off * SR); y[o:o + len(p)] += p
    return y


def load(name):
    with wave.open(os.path.join(HERE, 'assets', 'sfx', name + '.wav')) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    return d


def make():
    C5, E5, G5, C6, E6, G6, B6, G4 = 523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0, 1975.5, 392.0
    S = {}
    S['marimba'] = mix((0, marimba(C5, .5)), (.0, marimba(E5, .35)), (.0, marimba(G5, .3)), (.09, marimba(C6, .3)))
    for i, f in enumerate([C5, E5, G5, C6]): S[f'pop{i}'] = marimba(f, .45)
    S['step'] = mix((0, marimba(G4, .45)), (.08, marimba(C5, .45)))
    S['tock'] = .35 * mix((0, tone(1150, .08, .012)), (0, .6 * tone(620, .1, .02)))
    S['tick'] = .18 * tone(2400, .03, .004)
    S['tap'] = lp(load('click1'), 3500) * .45
    S['key'] = lp(load('click3'), 3000) * .22
    S['lock'] = mix((0, marimba(G4 / 2 * 2, .35)), (.05, .3 * tone(900, .08, .015)))
    for i, f in enumerate([E6, G6, B6]): S[f'bell{i}'] = bell(f, .22)
    S['bell2'] = bell(G6, .2)
    S['done'] = mix((0, bell(C6, .18)), (.06, bell(E6, .16)), (.12, bell(G6, .15)))
    return S


def reverb(x):
    n = int(1.4 * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / .35); ir = lp(ir, 4500); ir /= np.abs(ir).sum() / 5
    m = len(x) + n; N = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:len(x)]


def main():
    d = json.load(open(sys.argv[1])); S = make(); out = np.zeros(int((d['dur'] + .5) * SR))
    miss = set()
    for c in d['cues']:
        s = S.get(c['s'])
        if s is None: miss.add(c['s']); continue
        o = int(c['t'] * SR); seg = s[:max(0, len(out) - o)] * c['g']; out[o:o + len(seg)] += seg
    if miss: print('missing:', miss)
    y = out + .14 * reverb(out)
    y = lp(y, 9000)
    y *= .8 / max(1e-6, np.abs(y).max())
    pcm = (y * 32767).astype(np.int16)
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.stack([pcm, pcm], 1).tobytes())
    print('wrote', len(pcm) / SR)


main()
