#!/usr/bin/env python3
"""voice.py <project> [--engine piper|elevenlabs] [--voice NAME] [--speed 1.0] [--force]

Reads <project>/script.json + project.json, writes audio/vo.wav (48 kHz stereo) and timing.json.
Piper (default, free, offline): one clip per sentence, cached by hash(text, voice, speed), 0.35 s gap.
ElevenLabs (only if env ELEVENLABS_API_KEY is set): ONE request per video, real word times, cached; never retried.
Run with the repo venv:  .venv/bin/python scripts/voice.py <project>
"""
import argparse, base64, hashlib, json, os, re, subprocess, sys, wave, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES_DIR = os.path.join(ROOT, 'voices')
SR = 48000
LEAD = 0.30
TAIL = 0.60
# the user chooses the language; this only maps a chosen language to a default Piper voice
def _voice_map():
    """language code -> default Piper voice, from scripts/voices.json (single source for voice.py, setup.sh, translate.mjs)."""
    with open(os.path.join(ROOT, 'scripts', 'voices.json'), encoding='utf-8') as f: d = json.load(f)['langs']
    return {k: (d[v['alias']]['voice'] if 'alias' in v else v['voice']) for k, v in d.items()}


VOICE_MAP = _voice_map()   # nb no nn en en-us en-gb de nl fr es it pt pl sv da fi
EL_MODEL = 'eleven_multilingual_v2'
PACE_FILE = os.path.join(ROOT, 'scripts', 'pace.json')


def die(msg):
    print('VOICE ERROR: ' + msg, file=sys.stderr); sys.exit(1)


def jload(p):
    try:
        with open(p, encoding='utf-8') as f: return json.load(f)
    except FileNotFoundError: die(f'missing {p}')
    except json.JSONDecodeError as e: die(f'invalid JSON in {p}: {e}')


def speakable(t):
    t = re.sub(r'[*_`#>]+', '', t)
    return re.sub(r'\s+', ' ', t).strip()


def ffmpeg(*a):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], capture_output=True, text=True)
    if r.returncode: die('ffmpeg: ' + r.stderr.strip()[:300])


def read_wav_f32(path):
    import numpy as np
    with wave.open(path, 'rb') as w:
        ch, n = w.getnchannels(), w.getnframes()
        a = np.frombuffer(w.readframes(n), dtype='<i2').astype('float32') / 32768.0
    return a.reshape(-1, ch).mean(axis=1) if ch > 1 else a


def write_wav_stereo(path, mono):
    import numpy as np
    pcm = (np.clip(mono, -1, 1) * 32767).astype('<i2')
    st = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())


def normalise(a, target_rms_db=-21.0, peak=0.89):
    import numpy as np
    if a.size == 0: return a
    rms = float(np.sqrt(np.mean(a ** 2))) or 1e-6
    g = 10 ** (target_rms_db / 20) / rms
    m = float(np.max(np.abs(a))) or 1e-6
    return a * min(g, peak / m)


def word_times(text, start, end):
    """Estimate word times by character count (+ a small weight for trailing punctuation) inside a sentence."""
    words = text.split()
    if not words: return []
    wt = [len(w.strip('.,;:!?')) + 1 + (2.5 if re.search(r'[,;:]$', w) else 0) + (4 if re.search(r'[.!?]$', w) else 0) for w in words]
    tot, t, out = sum(wt), start, []
    for w, k in zip(words, wt):
        d = (end - start) * k / tot
        out.append({'w': w, 'start': round(t, 3), 'end': round(t + d, 3)}); t += d
    return out


# ------------------------------------------------------------------ piper
def piper_clip(voice, text, ls, cache_dir, key):
    out = os.path.join(cache_dir, key + '.wav')
    if os.path.exists(out): return out, False
    import warnings; warnings.filterwarnings('ignore', category=DeprecationWarning)
    from piper import SynthesisConfig
    raw = os.path.join(cache_dir, key + '.raw.wav')
    cfg = SynthesisConfig(length_scale=ls)
    rate = voice.config.sample_rate
    chunks = [c.audio_int16_bytes for c in voice.synthesize(text, syn_config=cfg)]
    with wave.open(raw, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(b''.join(chunks))
    tmp = os.path.join(cache_dir, key + '.tmp.wav')
    ffmpeg('-i', raw, '-ar', str(SR), '-ac', '1', tmp)
    import numpy as np
    pcm = (np.clip(normalise(read_wav_f32(tmp)), -1, 1) * 32767).astype('<i2')
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    os.remove(raw); os.remove(tmp)
    return out, True


def run_piper(sentences, vname, ls, gap_s, project):
    import numpy as np
    onnx = os.path.join(VOICES_DIR, vname + '.onnx')
    if not os.path.exists(onnx):
        die(f'voice {vname} not installed. Run scripts/setup.sh --langs <code> (or --langs all).')
    import warnings; warnings.filterwarnings('ignore', category=DeprecationWarning)
    from piper import PiperVoice
    voice = PiperVoice.load(onnx)
    cache = os.path.join(project, 'audio', 'cache'); os.makedirs(cache, exist_ok=True)
    parts, timing, t, fresh = [np.zeros(int(SR * LEAD), dtype='float32')], [], LEAD, 0
    for i, s in enumerate(sentences):
        text = speakable(s['text'])
        key = hashlib.sha1(f'{text}|{vname}|{ls:.3f}|v1'.encode()).hexdigest()[:16]
        path, new = piper_clip(voice, text, ls, cache, key)
        fresh += new
        a = read_wav_f32(path)
        d = len(a) / SR
        timing.append({'id': s['id'], 'start': round(t, 3), 'end': round(t + d, 3), 'words': word_times(text, t, t + d)})
        parts.append(a); t += d
        gap = gap_s if i < len(sentences) - 1 else TAIL
        parts.append(np.zeros(int(SR * gap), dtype='float32')); t += gap
    return np.concatenate(parts), timing, fresh


# ------------------------------------------------------------------ elevenlabs
def run_elevenlabs(sentences, voice_id, speed, project):
    import numpy as np
    key = os.environ.get('ELEVENLABS_API_KEY')
    if not key: die('ELEVENLABS_API_KEY is not set in the environment (never put the key in files).')
    if not voice_id: die('ElevenLabs needs a voice_id in project.json voice.voice (ask the user; never invent one).')
    texts = [speakable(s['text']) for s in sentences]
    full = ' '.join(texts)
    h = hashlib.sha1(f'{full}|{voice_id}|{EL_MODEL}|{speed}'.encode()).hexdigest()[:16]
    cache = os.path.join(project, 'audio', 'cache'); os.makedirs(cache, exist_ok=True)
    cj = os.path.join(cache, f'el-{h}.json')
    fresh = 0
    if not os.path.exists(cj):
        body = {'text': full, 'model_id': EL_MODEL, 'voice_settings': {'speed': max(0.7, min(1.2, speed))}}
        req = urllib.request.Request(
            f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128',
            data=json.dumps(body).encode(), method='POST',
            headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=300) as r: resp = json.load(r)
        except urllib.error.HTTPError as e:
            die(f'ElevenLabs HTTP {e.code}: {e.read().decode("utf-8", "replace")[:200]} (not retried; credits may have been used)')
        except Exception as e:
            die(f'ElevenLabs request failed: {type(e).__name__} (not retried)')
        with open(cj + '.tmp', 'w') as f: json.dump(resp, f)
        os.replace(cj + '.tmp', cj); fresh = len(sentences)
    resp = jload(cj)
    mp3 = os.path.join(cache, f'el-{h}.mp3'); wav = os.path.join(cache, f'el-{h}.wav')
    with open(mp3, 'wb') as f: f.write(base64.b64decode(resp['audio_base64']))
    ffmpeg('-i', mp3, '-ar', str(SR), '-ac', '1', wav)
    a = read_wav_f32(wav)
    al = resp.get('alignment') or resp.get('normalized_alignment')
    if not al: die('ElevenLabs response has no alignment data')
    ch, cs, ce = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    lead = int(SR * LEAD)
    timing, pos = [], 0
    for s, tx in zip(sentences, texts):
        i0, i1 = pos, pos + len(tx); pos = i1 + 1
        i1 = min(i1, len(ch)); i0 = min(i0, len(ch) - 1)
        words, cur, wstart = [], '', None
        for k in range(i0, i1):
            c = ch[k]
            if c.isspace():
                if cur: words.append({'w': cur, 'start': round(wstart + LEAD, 3), 'end': round(ce[k - 1] + LEAD, 3)}); cur = ''
            else:
                if not cur: wstart = cs[k]
                cur += c
        if cur: words.append({'w': cur, 'start': round(wstart + LEAD, 3), 'end': round(ce[i1 - 1] + LEAD, 3)})
        st = words[0]['start'] if words else round(cs[i0] + LEAD, 3)
        en = words[-1]['end'] if words else st
        timing.append({'id': s['id'], 'start': st, 'end': en, 'words': words})
    audio = np.concatenate([np.zeros(lead, dtype='float32'), normalise(a), np.zeros(int(SR * TAIL), dtype='float32')])
    return audio, timing, fresh


def apply_holds(audio, timing, sentences, holds, min_scene):
    """Insert silence after each scene's last sentence (hold + enough to reach min_scene), shift later timings.
    Returns audio, timing, scenes[{id,start,end,hold}]."""
    import numpy as np
    order, bysent = [], {}
    for s in sentences:
        sc = s.get('scene') or '_'
        if not order or order[-1] != sc: order.append(sc)
        bysent.setdefault(sc, []).append(s['id'])
    tmap = {t['id']: t for t in timing}
    pieces, scenes, shift, cursor = [], [], 0.0, 0   # cursor: sample index in original audio
    for k, sc in enumerate(order):
        first, last = tmap[bysent[sc][0]], tmap[bysent[sc][-1]]
        for sid in bysent[sc]:
            t = tmap[sid]; t['start'] = round(t['start'] + shift, 3); t['end'] = round(t['end'] + shift, 3)
            for w in t['words']: w['start'] = round(w['start'] + shift, 3); w['end'] = round(w['end'] + shift, 3)
        dur = last['end'] - first['start']
        hold = float(holds.get(sc, 0))
        if dur + hold < min_scene: hold = min_scene - dur
        cut = int((last['end'] - shift) * SR + 0.12 * SR) if k < len(order) - 1 else len(audio)
        cut = min(max(cut, cursor), len(audio))
        pieces.append(audio[cursor:cut]); cursor = cut
        if hold > 0.01 and k < len(order) - 1:
            pieces.append(np.zeros(int(hold * SR), dtype='float32')); shift += hold
        elif k == len(order) - 1 and hold > 0.01:
            pieces.append(np.zeros(int(hold * SR), dtype='float32'))
        scenes.append({'id': sc, 'start': first['start'], 'end': round(last['end'], 3), 'hold': round(hold, 2)})
    return np.concatenate(pieces), timing, scenes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project'); ap.add_argument('--engine'); ap.add_argument('--voice'); ap.add_argument('--speed', type=float)
    ap.add_argument('--force', action='store_true', help='ignore the sentence cache')
    a = ap.parse_args()
    P = os.path.abspath(a.project)
    proj, script = jload(os.path.join(P, 'project.json')), jload(os.path.join(P, 'script.json'))
    sentences = script.get('sentences') or die('script.json has no sentences')
    ids = [s['id'] for s in sentences]
    if len(set(ids)) != len(ids): die('duplicate sentence ids in script.json')
    lang = (script.get('lang') or proj.get('lang') or '').lower()
    if not lang: die('language not set: ask the user and set "lang" in project.json')
    v = proj.get('voice') or {}
    engine = (a.engine or v.get('engine') or 'piper').lower()
    pace = proj.get('pace')
    table = jload(PACE_FILE)
    if pace not in ('calm', 'normal', 'brisk'): die('pace not set: ask the user (calm|normal|brisk) and set "pace" in project.json')
    pc = table[pace]
    holds = (jload(os.path.join(P, 'pace.json')).get('holds', {}) if os.path.exists(os.path.join(P, 'pace.json')) else {})
    user_speed = a.speed or v.get('speed') or 1.0
    if a.force:
        import shutil; shutil.rmtree(os.path.join(P, 'audio', 'cache'), ignore_errors=True)
    os.makedirs(os.path.join(P, 'audio'), exist_ok=True)
    if engine == 'elevenlabs':
        audio, timing, fresh = run_elevenlabs(sentences, a.voice or v.get('voice'), pc['el_speed'] * user_speed, P)
    else:
        vname = a.voice or v.get('voice') or VOICE_MAP.get(lang) or die(f'no default Piper voice for language "{lang}" (known: {", ".join(sorted(VOICE_MAP))}); set voice.voice in project.json')
        audio, timing, fresh = run_piper(sentences, vname, pc['length_scale'] / max(0.5, min(2.0, user_speed)), pc['gap'], P)
    audio, timing, scenes = apply_holds(audio, timing, sentences, holds, pc['min_scene'])
    write_wav_stereo(os.path.join(P, 'audio', 'vo.wav'), audio)
    dur = round(len(audio) / SR, 3)
    with open(os.path.join(P, 'timing.json'), 'w', encoding='utf-8') as f:
        json.dump({'duration': dur, 'pace': pace, 'sentences': timing, 'scenes': scenes}, f, ensure_ascii=False, indent=1)
    print(f'DURATION {dur:.1f} s, {len(sentences)} sentences, {fresh} re-synthesised ({engine}, {pace}, +{sum(x["hold"] for x in scenes):.1f} s holds)')


if __name__ == '__main__':
    main()
