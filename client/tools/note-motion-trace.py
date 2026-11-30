"""Separate diagnostic capture; never mix tracing with percentile benchmarks."""
import argparse, pathlib, re, runpy, subprocess, time

bench = runpy.run_path(str(pathlib.Path(__file__).with_name('note-motion-perf.py')))
adb, snapshot, center, tap = (bench[x] for x in ['adb', 'snapshot', 'center', 'tap'])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('label')
    args = ap.parse_args()
    assert re.fullmatch(r'[a-zA-Z0-9_-]+', args.label)
    bench['verify']()
    out = bench['ROOT'] / 'verification' / args.label
    out.mkdir(exist_ok=False)
    close = center(snapshot(out / 'full.xml'), '플레이어 접기')
    tap(close); time.sleep(1)
    opened = center(snapshot(out / 'mini.xml'), '전체 플레이어 열기')
    tap(opened); time.sleep(1)
    remote = '/data/local/tmp/briefly-motion.atrace'
    # Android 10 on this Note does not expose a running Perfetto traced service.
    # atrace is supported without enabling services or changing device settings.
    capture = subprocess.Popen([str(bench['ADB']), '-P', '5038', '-s', bench['ENDPOINT'],
        'shell', 'atrace', '-z', '-b', '16384', '-t', '12', '-a', bench['PACKAGE'],
        'gfx', 'view', 'sched', 'freq', 'idle', '-o', remote],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        time.sleep(1)
        for _ in range(3):
            tap(close); time.sleep(1); tap(opened); time.sleep(1)
        stdout, stderr = capture.communicate(timeout=25)
        assert capture.returncode == 0, stderr.decode(errors='replace')
        (out / 'capture.log').write_bytes(stdout + stderr)
        adb('pull', remote, out / 'motion.atrace')
        assert center(snapshot(out / 'end.xml'), '플레이어 접기') == close
        print(out / 'motion.atrace')
    finally:
        if capture.poll() is None:
            capture.terminate()  # only this bounded capture's local client
            capture.wait(timeout=5)

if __name__ == '__main__':
    main()
