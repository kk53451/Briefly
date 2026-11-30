"""Note-only release benchmark; never changes servers, ports or device settings."""
import argparse, json, math, os, pathlib, re, subprocess, time
import xml.etree.ElementTree as ET
ROOT = pathlib.Path(__file__).resolve().parents[1]
PACKAGE = 'com.briefly.preview'
SDK = pathlib.Path(os.environ.get('ANDROID_HOME') or pathlib.Path(os.environ['LOCALAPPDATA']) / 'Android/Sdk')
ADB = SDK / 'platform-tools/adb.exe'
ENDPOINT = os.environ.get('BRIEFLY_NOTE_ENDPOINT') or json.loads((ROOT / '.expo/note-device.json').read_text())['endpoint']
assert re.fullmatch(r'(?:\d{1,3}\.){3}\d{1,3}:5556', ENDPOINT)
def adb(*args, timeout=25):
    p = subprocess.run([str(ADB), '-P', '5038', '-s', ENDPOINT, *map(str,args)], capture_output=True, timeout=timeout)
    if p.returncode: raise RuntimeError(p.stderr.decode('utf-8', errors='replace'))
    return p.stdout.decode('utf-8', errors='replace').replace('\r','')
def verify():
    assert adb('shell','getprop','ro.product.model').strip() == 'SM-N960N'
    assert adb('shell','getprop','ro.serialno').strip() == '280858a469217ece'
    assert re.findall(r'\d+x\d+',adb('shell','wm','size'))[-1]=='1080x2220', 'Recalibrate Note gesture coordinates for this resolution'
    p = adb('shell','dumpsys','package',PACKAGE)
    assert 'DEBUGGABLE' not in p, 'Install release APK first'
    return p
def snapshot(path):
    remote='/sdcard/briefly-perf-ui.xml'
    assert 'dumped to:' in adb('shell','uiautomator','dump',remote)
    xml=adb('shell','cat',remote)
    path.write_text(xml,encoding='utf-8')
    return [n.attrib for n in ET.fromstring(xml).iter('node') if n.get('package')==PACKAGE]
def center(nodes,label):
    matches=[n for n in nodes if n.get('content-desc')==label]
    assert len(matches)==1,(label,len(matches))
    x1,y1,x2,y2=map(int,re.findall(r'\d+',matches[0]['bounds']))
    assert x2>x1 and y2>y1
    return ((x1+x2)//2,(y1+y2)//2)
def tap(p): adb('shell','input','tap',*p)
def parse(raw):
    # Samsung's framestats ring exposes only two rows here. Aggregate the full
    # HWUI duration histogram instead; its buckets are approximate milliseconds.
    histogram=re.search(r'^HISTOGRAM: (.+)$',raw,re.M).group(1)
    frames=[int(ms) for ms,count in re.findall(r'(\d+)ms=(\d+)',histogram) for _ in range(int(count))]
    summary={k:int(re.search(p,raw).group(1)) for k,p in {
        'total':r'Total frames rendered: (\d+)','janky':r'Janky frames: (\d+)',
        'deadline_missed':r'Number Frame deadline missed: (\d+)'}.items()}
    assert len(frames)==summary['total'], 'Incomplete duration histogram'
    return frames,summary

def aggregate_results(results,modes):
    aggregate={}
    for mode in modes:
        rows=[r for r in results if r['mode']==mode]; frames=sorted(x for r in rows for x in r['histogram_ms'])
        aggregate[mode]={'frames':len(frames),'janky':sum(r['janky'] for r in rows),'deadline_missed':sum(r['deadline_missed'] for r in rows),
            **{f'p{p}_bucket_ms':frames[min(len(frames)-1,math.ceil(len(frames)*p/100)-1)] if frames else None for p in [50,90,95,99]},
            'over_50ms_bucket':sum(x>50 for x in frames),'over_100ms_bucket':sum(x>100 for x in frames),'max_bucket_ms':max(frames) if frames else None}
    return aggregate

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('label'); ap.add_argument('--cycles',type=int,default=3)
    ap.add_argument('--playing',action='store_true'); ap.add_argument('--modes',nargs='+',choices=['tap','drag','fling'],default=['tap','drag','fling']); args=ap.parse_args()
    assert re.fullmatch(r'[a-zA-Z0-9_-]+',args.label)
    out=ROOT/'verification'/args.label; out.mkdir(exist_ok=False)
    (out/'package.txt').write_text(verify(),encoding='utf-8')
    for service in ['battery','thermalservice','display']:
        (out/f'{service}-before.txt').write_text(adb('shell','dumpsys',service),encoding='utf-8')
    full=snapshot(out/'full.xml'); close=center(full,'플레이어 접기')
    if args.playing:
        play=center(full,'재생'); timeline=center(full,'재생 위치'); tap((70,timeline[1])); time.sleep(.4)
    full_handle=(540,close[1])
    tap(close); time.sleep(.9)
    mini=snapshot(out/'mini.xml'); open_point=center(mini,'전체 플레이어 열기'); mini_handle=(540,center(mini,'플레이어 펼치기')[1])
    tap(open_point); time.sleep(.9)
    tap(close); time.sleep(.9); tap(open_point); time.sleep(.9)
    if args.playing:
        tap(play); time.sleep(.5)
        (out/'media-start.txt').write_text(adb('shell','dumpsys','media_session'),encoding='utf-8')
    results=[]
    for mode in args.modes:
        for cycle in range(args.cycles):
            adb('shell','dumpsys','gfxinfo',PACKAGE,'reset')
            if mode=='tap':
                tap(close); time.sleep(.9); tap(open_point)
            else:
                duration=650 if mode=='drag' else 180
                adb('shell','input','swipe',*full_handle,mini_handle[0],mini_handle[1]-100,duration)
                time.sleep(.9)
                adb('shell','input','swipe',*mini_handle,full_handle[0],full_handle[1]+100,duration)
            time.sleep(.9)
            raw=adb('shell','dumpsys','gfxinfo',PACKAGE,'framestats'); (out/f'{mode}-{cycle+1}.txt').write_text(raw,encoding='utf-8')
            frames,summary=parse(raw); result={'mode':mode,'cycle':cycle+1,**summary,'histogram_ms':frames}; results.append(result)
            print(json.dumps({k:v for k,v in result.items() if k!='histogram_ms'}),flush=True)
        if not args.playing: assert center(snapshot(out/f'{mode}-end.xml'),'플레이어 접기')==close
    if args.playing:
        (out/'media-end.txt').write_text(adb('shell','dumpsys','media_session'),encoding='utf-8')
        tap(play); time.sleep(.5)
        assert center(snapshot(out/'playing-end-paused.xml'),'재생')==play
    aggregate=aggregate_results(results,args.modes)
    (out/'results.json').write_text(json.dumps({'timing_source':'gfxinfo HISTOGRAM (millisecond buckets)','aggregate':aggregate,'cycles':results},indent=2),encoding='utf-8')
    for service in ['battery','thermalservice']:
        (out/f'{service}-after.txt').write_text(adb('shell','dumpsys',service),encoding='utf-8')
    print(json.dumps(aggregate,indent=2),flush=True)
if __name__=='__main__': main()
