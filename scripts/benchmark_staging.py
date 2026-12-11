"""Compare two BoothOps deployments using an authorized staging session."""
import argparse
import json
import math
import os
import statistics
import time

import httpx


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline")
    parser.add_argument("candidate")
    parser.add_argument("--task-id", required=True, type=int)
    parser.add_argument("--samples", type=int, default=50)
    args = parser.parse_args()
    if args.samples < 1:
        parser.error("--samples must be positive")
    cookie = os.environ["BOOTH_STAGING_COOKIE"]
    paths = ["me", "booths/page?filter=All&q=&limit=30", "dashboard",
             "dashboard/board/tasks/all?limit=15", f"tasks/{args.task_id}"]
    for url in (args.baseline, args.candidate):
        if not url.startswith("https://"):
            parser.error("Use trusted HTTPS staging deployment URLs")
        headers = {"Cookie": cookie}
        bypass = os.environ.get("BOOTH_VERCEL_BYPASS")
        if bypass and url == args.candidate:
            headers["x-vercel-protection-bypass"] = bypass
        with httpx.Client(base_url=url, headers=headers, timeout=30) as client:
            for path in paths:
                samples = []
                for index in range(args.samples + 1):
                    start = time.perf_counter()
                    response = client.get("/api/v1/" + path)
                    elapsed = round((time.perf_counter() - start) * 1000, 1)
                    response.raise_for_status()
                    response.json()
                    print(json.dumps(dict(deployment=url, path=path, sample=index, ms=elapsed,
                                          request_id=response.headers.get("x-vercel-id"))), flush=True)
                    if index:
                        samples.append(elapsed)
                print(json.dumps(dict(deployment=url, path=path, median_ms=statistics.median(samples),
                                      p95_ms=sorted(samples)[math.ceil(.95 * len(samples)) - 1])))


if __name__ == "__main__":
    main()
