"""Measure PCM samples before concatenation; never infer segment times from text length."""
import hashlib
import json
from pathlib import Path
import subprocess
import wave

root = Path(__file__).resolve().parents[1]
edition = json.loads((root / 'src/data/edition.json').read_text(encoding='utf-8'))
segments, frames, cursor, params = [], [], 0, None
for issue in edition['issues']:
    with wave.open(str(root / '.audio-build' / f"{issue['id']}.wav"), 'rb') as audio:
        current = (audio.getnchannels(), audio.getsampwidth(), audio.getframerate())
        if params is None:
            params = current
        assert current == params, 'All segments must use the same PCM format'
        count = audio.getnframes()
        frames.append(audio.readframes(count))
        spoken = issue['title'] + '. ' + issue['summary'] + ' ' + ' '.join(issue['paragraphs'])
        segments.append({'issueId': issue['id'], 'start': cursor / params[2], 'end': (cursor + count) / params[2], 'textSha256': hashlib.sha256(spoken.encode()).hexdigest()})
        cursor += count
with wave.open(str(root / '.audio-build/edition.wav'), 'wb') as output:
    output.setnchannels(params[0])
    output.setsampwidth(params[1])
    output.setframerate(params[2])
    output.writeframes(b''.join(frames))
target = root / 'assets/audio/edition-024.mp3'
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(root / '.audio-build/edition.wav'), '-codec:a', 'libmp3lame', '-b:a', '64k', str(target)], check=True)
metadata = {'editionId': edition['id'], 'revision': edition['revision'], 'voice': 'Microsoft Heami Desktop', 'purpose': 'Local technical validation, not a published podcast', 'timingMethod': 'Concatenated PCM frame counts', 'duration': cursor / params[2], 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'segments': segments}
(root / 'src/data/audio-manifest.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps(metadata, ensure_ascii=False, indent=2))
