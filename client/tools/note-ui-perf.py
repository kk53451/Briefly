"""Note-only release UI benchmark; no server, port or device-setting changes.

Compare identical builds/scenarios with the same theme, font size and saved
playback position. Cold launches, warm-up, XML inspection and evidence collection
are outside the measured windows. This reports HWUI frame-duration buckets, not
input-to-first-frame latency. Only Briefly is force-stopped to keep audio paused.
"""
import argparse
import json
import pathlib
import re
import runpy
import time


BASE = runpy.run_path(str(pathlib.Path(__file__).with_name('note-motion-perf.py')))
ROOT, PACKAGE = BASE['ROOT'], BASE['PACKAGE']
adb, verify, snapshot, center, tap, parse, aggregate_results = (
    BASE[name] for name in ['adb', 'verify', 'snapshot', 'center', 'tap', 'parse', 'aggregate_results']
)
SETTLE_SECONDS = 0.9
SWIPE_MS = 650
TABS = ('오늘', '이슈', '설정', '듣기')


def bounds(node):
    values = list(map(int, re.findall(r'-?\d+', node['bounds'])))
    assert len(values) == 4, node
    x1, y1, x2, y2 = values
    assert 0 <= x1 < x2 <= 1080 and 0 <= y1 < y2 <= 2220, node
    return x1, y1, x2, y2


def assert_paused(nodes):
    labels = {node.get('content-desc') for node in nodes}
    assert not labels.intersection({'일시정지', '미니 플레이어 일시정지', '시안 일시정지'}), 'Playback must remain paused'


def cold_open(route, out):
    # verify() is called before any device mutation in main(). The imported adb
    # helper always addresses the verified Note through private server 5038.
    adb('shell', 'am', 'force-stop', PACKAGE)
    uri = 'briefly-preview:///' if route == '/' else 'briefly-preview://' + route.lstrip('/')
    launch = adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', uri, PACKAGE)
    (out / 'launch.txt').write_text(launch, encoding='utf-8')
    assert 'Status: ok' in launch, launch
    time.sleep(1.2)
    nodes = snapshot(out / 'start.xml')
    assert_paused(nodes)
    return nodes


def prepare_tabs(out):
    nodes = cold_open('/', out)
    points = {label: center(nodes, label) for label in TABS}

    def round_trip():
        for label in TABS:
            tap(points[label])
            time.sleep(SETTLE_SECONDS)

    def check_end():
        ended = snapshot(out / 'end.xml')
        assert_paused(ended)
        for label, point in points.items():
            assert center(ended, label) == point, 'Navigation geometry changed'
        selected = [node for node in ended if node.get('content-desc') == TABS[-1]]
        assert len(selected) == 1 and selected[0].get('selected') == 'true', 'Final 듣기 tab was not selected'

    return round_trip, check_end, {'route': '/', 'tab_order': TABS, 'tap_centers': points}


def prepare_reader_scroll(out):
    nodes = cold_open('/issues/seat', out)
    readers = [node for node in nodes if node.get('resource-id', '').split('/')[-1] == 'reader-scroll']
    assert len(readers) == 1, 'Expected one visible reader-scroll resource ID; do not guess coordinates'
    x1, y1, x2, y2 = bounds(readers[0])
    assert readers[0].get('scrollable') == 'true', 'Reader is not scrollable at this viewport/font size'
    assert y2 - y1 >= 300, 'Reader viewport is too small for this scenario'
    inset = min(90, (y2 - y1) // 4)
    top = ((x1 + x2) // 2, y1 + inset)
    bottom = (top[0], y2 - inset)
    edition = json.loads((ROOT / 'src/data/edition.json').read_text(encoding='utf-8'))
    title = next(issue['title'] for issue in edition['issues'] if issue['id'] == 'seat')
    anchors = [node for node in nodes if node.get('text') == title]
    assert len(anchors) == 1, 'Reader title is not uniquely visible at the initial position'
    initial_title_bounds = bounds(anchors[0])

    def round_trip():
        adb('shell', 'input', 'swipe', *bottom, *top, SWIPE_MS)
        time.sleep(SETTLE_SECONDS)
        adb('shell', 'input', 'swipe', *top, *bottom, SWIPE_MS)
        time.sleep(SETTLE_SECONDS)

    def check_end():
        ended = snapshot(out / 'end.xml')
        assert_paused(ended)
        anchors = [node for node in ended if node.get('text') == title]
        assert len(anchors) == 1, 'Reader title missing after scroll round trips'
        assert bounds(anchors[0]) == initial_title_bounds, 'Scroll did not return to its initial position'

    return round_trip, check_end, {
        'route': '/issues/seat', 'viewport_bounds': [x1, y1, x2, y2],
        'swipe_top': top, 'swipe_bottom': bottom, 'swipe_ms': SWIPE_MS,
        'title': title, 'initial_title_bounds': initial_title_bounds,
    }


def save_services(out, suffix, services=('battery', 'thermalservice')):
    for service in services:
        (out / f'{service}-{suffix}.txt').write_text(adb('shell', 'dumpsys', service), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('label', help='New directory name under client/verification')
    parser.add_argument('--cycles', type=int, default=8)
    parser.add_argument('--modes', nargs='+', choices=['tabs', 'reader-scroll'], default=['tabs', 'reader-scroll'])
    args = parser.parse_args()
    if not re.fullmatch(r'[a-zA-Z0-9_-]+', args.label):
        parser.error('label must contain only letters, digits, hyphens or underscores')
    if args.cycles < 1:
        parser.error('--cycles must be positive')
    modes = list(dict.fromkeys(args.modes))
    out = ROOT / 'verification' / args.label
    out.mkdir(exist_ok=False)
    (out / 'package.txt').write_text(verify(), encoding='utf-8')
    save_services(out, 'before', ('battery', 'thermalservice', 'display'))
    config = {
        'endpoint': BASE['ENDPOINT'], 'adb_port': 5038, 'package': PACKAGE,
        'cycles_per_mode': args.cycles, 'settle_seconds': SETTLE_SECONDS,
        'warmup_round_trips': 1, 'playback': 'paused via Briefly-only force-stop before each mode',
        'scenarios': {},
    }
    results = []
    for mode in modes:
        mode_out = out / mode
        mode_out.mkdir()
        prepare = prepare_tabs if mode == 'tabs' else prepare_reader_scroll
        run_cycle, check_end, scenario = prepare(mode_out)
        config['scenarios'][mode] = scenario
        (out / 'config.json').write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding='utf-8')
        run_cycle()  # warm-up outside the measured interval
        save_services(mode_out, 'before')
        for cycle in range(1, args.cycles + 1):
            adb('shell', 'dumpsys', 'gfxinfo', PACKAGE, 'reset')
            run_cycle()
            raw = adb('shell', 'dumpsys', 'gfxinfo', PACKAGE, 'framestats')
            (mode_out / f'cycle-{cycle}.txt').write_text(raw, encoding='utf-8')
            frames, summary = parse(raw)
            assert frames, 'No rendered frames were captured'
            result = {'mode': mode, 'cycle': cycle, **summary, 'histogram_ms': frames}
            results.append(result)
            print(json.dumps({key: value for key, value in result.items() if key != 'histogram_ms'}), flush=True)
        check_end()  # XML inspection never runs inside a measured interval
        save_services(mode_out, 'after')
    aggregate = aggregate_results(results, modes)
    (out / 'results.json').write_text(json.dumps({
        'timing_source': 'gfxinfo HISTOGRAM (millisecond buckets)',
        'aggregate': aggregate, 'cycles': results,
    }, indent=2), encoding='utf-8')
    save_services(out, 'after')
    print(json.dumps(aggregate, indent=2), flush=True)


if __name__ == '__main__':
    main()
