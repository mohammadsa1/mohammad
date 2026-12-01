"""Build the SFX track from cues.json. Usage: python3 sfx.py cues.json out.wav"""
import json, sys, wave, os
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)


def env(n, a=.005, r=.2):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
    return e


def sine_sweep(f0, f1, dur, curve='exp'):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur) if curve == 'exp' else f0 + (f1 - f0) * t / dur
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.
    for i, v in enumerate(x):
        s = (1 - a) * v + a * s; y[i] = s
    return y


def bandsweep(x, f0, f1):
    # time-varying lowpass minus a lower lowpass ~ moving band
    n = len(x); y = np.zeros(n); s1 = s2 = 0.
    fs = f0 * (f1 / f0) ** (np.arange(n) / n)
    for i in range(n):
        a1 = np.exp(-2 * np.pi * fs[i] * 1.6 / SR); a2 = np.exp(-2 * np.pi * fs[i] * .6 / SR)
        s1 = (1 - a1) * x[i] + a1 * s1; s2 = (1 - a2) * x[i] + a2 * s2
        y[i] = s1 - s2
    return y


def bell(f, dur=1.2, amp=1.):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for ratio, g, d in [(1, 1, .9), (2.0, .5, .5), (2.76, .35, .35), (5.4, .2, .18), (8.9, .1, .1)]:
        y += g * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (d * dur * .6))
    return amp * y * np.minimum(1, t / .002)


def pluck(f, dur=.6):
    n = int(dur * SR); N = int(SR / f); buf = rng.uniform(-1, 1, N); y = np.zeros(n)
    for i in range(n):
        y[i] = buf[i % N]; buf[i % N] = .5 * (buf[i % N] + buf[(i + 1) % N]) * .996
    return y * env(n, .001, .35)


def load_wav(name):
    p = os.path.join(HERE, 'assets', 'sfx', name + '.wav')
    with wave.open(p) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        if w.getnchannels() == 2: d = d.reshape(-1, 2).mean(1)
    return d


def make():
    S = {}
    # boom: sub drop + thump
    n = int(1.4 * SR); b = sine_sweep(70, 32, 1.4) * env(n, .003, .45)
    b += onepole_lp(noise(1.4), 180) * env(n, .001, .08) * 3
    S['boom'] = np.tanh(b * 1.6) * .9
    # impact: mid punch + noisy tail
    n = int(.9 * SR); x = sine_sweep(160, 55, .9) * env(n, .002, .18) + onepole_lp(noise(.9), 2500) * env(n, .001, .12) * .8
    S['impact'] = np.tanh(x * 1.3) * .8
    S['thud'] = np.tanh(sine_sweep(120, 55, .35) * env(int(.35 * SR), .002, .09) * 1.8) * .8
    # whooshes
    for k, (dur, f0, f1, g) in {'whoosh': (.5, 300, 3500, 1.0), 'zip': (.32, 800, 6000, .8), 'send': (.35, 500, 5000, .8)}.items():
        n = int(dur * SR); t = np.arange(n) / n
        e = np.sin(np.pi * t ** .7) ** 2
        S[k] = bandsweep(noise(dur), f0, f1) * e * g * 2.2
    # riser
    n = int(1.05 * SR); t = np.arange(n) / n
    r = bandsweep(noise(1.05), 300, 6000) * t ** 2 * 2 + sine_sweep(180, 900, 1.05) * t ** 3 * .25
    S['riser'] = r * .9
    # pop
    n = int(.09 * SR); S['pop'] = sine_sweep(380, 980, .09) * env(n, .001, .03) * .8
    S['tick'] = (np.sin(2 * np.pi * 3200 * np.arange(int(.03 * SR)) / SR) * env(int(.03 * SR), .0005, .006)) * .6
    # buzz (error)
    n = int(.42 * SR); t = np.arange(n) / SR
    bz = np.sign(np.sin(2 * np.pi * 98 * t)) * .5 + np.sign(np.sin(2 * np.pi * 104 * t)) * .5
    gate = ((t % .14) < .1).astype(float)
    S['buzz'] = onepole_lp(bz, 1800) * gate * .45
    # musical
    notes = [523.25, 659.25, 783.99, 1046.5]
    for i, f in enumerate(notes): S[f'pluck{i}'] = pluck(f) * .7
    for i, f in enumerate([1318.5, 1568.0, 1975.5]): S[f'chime{i}'] = bell(f, .9, .35)
    succ = np.zeros(int(1.6 * SR))
    for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
        o = int(i * .07 * SR); bb = bell(f, 1.2, .3); succ[o:o + len(bb)] += bb[:len(succ) - o]
    S['success'] = succ
    S['ding'] = bell(1760, 1.4, .4)
    # shimmer
    n = int(1.3 * SR); t = np.arange(n) / SR; sh = np.zeros(n)
    for k in range(14):
        f = rng.uniform(2500, 7500); ph = rng.uniform(0, 1.2)
        sh += np.sin(2 * np.pi * f * t) * np.exp(-((t - ph * .6) ** 2) / .02)
    S['shimmer'] = sh * np.minimum(1, t / .05) * np.exp(-t / .6) * .12
    for name in ['cardPlace3', 'cardPlace1', 'cardSlide1', 'cardSlide3', 'mouseclick1', 'switch7', 'bookFlip1', 'chipLay1', 'click1', 'click3', 'click5', 'lowDown']:
        S[name] = load_wav(name)
    S['notify'] = load_wav('twoTone1') * .8
    return S


def reverb(x):
    n = int(1.2 * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / .28); ir = onepole_lp(ir, 5000); ir /= np.abs(ir).sum() / 6
    m = len(x) + n - 1; N = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:len(x)]


def main():
    data = json.load(open(sys.argv[1])); dur = data['dur'] + .3
    S = make(); out = np.zeros(int(dur * SR))
    missing = set()
    for c in data['cues']:
        s = S.get(c['s'])
        if s is None: missing.add(c['s']); continue
        o = int(c['t'] * SR); seg = s[:max(0, len(out) - o)] * c['g']; out[o:o + len(seg)] += seg
    if missing: print('missing sounds:', missing)
    wet = reverb(out) * .18
    mix = out + wet
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix *= .89 / max(1e-6, np.abs(mix).max())
    pcm = (mix * 32767).astype(np.int16)
    st = np.stack([pcm, pcm], 1)
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
    print('wrote', sys.argv[2], len(pcm) / SR, 's')


main()
