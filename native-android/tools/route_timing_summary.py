"""Summarize successful RouteTimingProbe logs with separate return and early-interruption samples."""
import argparse
import hashlib
import json
import statistics
from pathlib import Path


def cohort(paths):
    runs = []
    all_rows = []
    for path in paths:
        data = path.read_bytes()
        encoding = "utf-16" if data.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
        lines = data.decode(encoding).splitlines()
        if "INSTRUMENTATION_CODE: -1" not in lines:
            raise ValueError(f"Incomplete instrumentation run: {path}")
        result = {
            key: json.loads(value)
            for line in lines if line.startswith("INSTRUMENTATION_RESULT: route_")
            for key, value in [line.removeprefix("INSTRUMENTATION_RESULT: ").split("=", 1)]
        }
        rows = result["route_samples"]
        count, leftover = divmod(len(rows), 4)
        expected = {(i, route, early) for i in range(1, count + 1)
                    for route in ("search", "article") for early in (False, True)}
        observed = {(r["trial"], r["from"], r["early_next_tap"]) for r in rows}
        if not count or leftover or observed != expected:
            raise ValueError(f"Unbalanced route trials: {path}")
        runs.append({"log": path.name, "calibration": result["route_calibration"], "samples": rows})
        all_rows.extend(rows)

    summaries = {}
    for route in ("search", "article"):
        for early in (False, True):
            group = [r for r in all_rows if r["from"] == route and r["early_next_tap"] == early]
            metrics = ["return_hold_ms", "up_to_selected_home_menu_ms", "up_to_home_content_ms"]
            if route == "search":
                metrics.append("down_to_home_menu_pressed_ms")
            if early:
                metrics += ["return_up_to_next_down_ms", "next_down_to_app_dispatch_ms",
                            "next_up_to_app_dispatch_ms", "next_up_to_feed_content_ms"]
            summary = {"trials": len(group)}
            for field in metrics:
                values = [r[field] for r in group if r[field] is not None]
                if any(v < 0 for v in values):
                    raise ValueError(f"Negative {field} in {route} trials")
                summary[field] = {
                    "observed": len(values),
                    "median": statistics.median(values) if values else None,
                    "min": min(values, default=None),
                    "max": max(values, default=None),
                }
            summaries[f"{route}_{'interrupted' if early else 'return'}"] = summary
    return {"summary": summaries, "runs": runs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", type=Path, required=True, nargs="+")
    parser.add_argument("--after", type=Path, required=True, nargs="+")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--before-apk", type=Path)
    parser.add_argument("--after-apk", type=Path)
    parser.add_argument("--probe-apk", type=Path)
    args = parser.parse_args()
    result = {
        "unit": "ms",
        "method": [
            "Search > Home uses the bottom Home button. Article > Home opens the first featured story and presses its back arrow.",
            "Uninterrupted returns measure the fully selected Home menu at its settled position and representative central Home content independently by comparison with settled reference pixels. Search also calibrates initial pressed feedback via a stationary DOWN and CANCEL.",
            "Window PixelCopy downsamples a common app-window buffer. The first matching copy receipt is an upper bound including sampling and copy time; it does not identify physical panel scanout.",
            "In separate interrupted trials, an independent worker injects Feed DOWN at a target of 96 ms after return UP, then Feed UP 32 ms later. These inputs are scheduled without waiting for a copy or for Home to be visible. Actual injection offsets are recorded.",
            "The Window.Callback observer timestamps entry to app touch dispatch for that exact follow-up DOWN/UP. The Feed-content metric runs from that follow-up UP to a matching copy of the visible Feed content.",
            "A null sample denotes no observed match in its window, including a Home buffer superseded by Feed. Summaries show how many contributed. Each process calibrates its own screen references.",
        ],
        "before": cohort(args.before),
        "after": cohort(args.after),
    }
    for name, path in (("before_apk", args.before_apk), ("after_apk", args.after_apk),
                       ("probe_apk", args.probe_apk)):
        if path:
            with path.open("rb") as apk:
                result[name] = {"name": path.name, "sha256": hashlib.file_digest(apk, "sha256").hexdigest()}
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
