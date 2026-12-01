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
    """Very soft palette: everything low-passed, no bells or chimes."""
    S = {}
    def bloop(f0, f1, dur, g):
        n = int(dur * SR); t = np.arange(n) / SR
        f = f0 + (f1 - f0) * t / dur
        return g * lp(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur / 3)) * np.minimum(1, t / .004), 1800)
    S['thump'] = bloop(150, 90, .22, .9)
    S['tock'] = lp(.5 * tone(700, .07, .012), 2200)
    for i, f in enumerate([330, 370, 415, 440]): S[f'pop{i}'] = bloop(f, f * .85, .09, .45)
    S['step'] = bloop(260, 200, .12, .5)
    S['tick'] = lp(.12 * tone(1400, .03, .004), 2200)
    S['tap'] = lp(load('click1'), 2000) * .35
    S['key'] = lp(load('click3'), 1800) * .16
    S['lock'] = bloop(200, 150, .15, .55)
    for name in ['marimba', 'bell0', 'bell1', 'bell2', 'done']: S[name] = bloop(300, 260, .1, .35)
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
    y = out + .08 * reverb(out)
    y = lp(y, 4000)
    y *= .8 / max(1e-6, np.abs(y).max())
    pcm = (y * 32767).astype(np.int16)
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.stack([pcm, pcm], 1).tobytes())
    print('wrote', len(pcm) / SR)


main()
