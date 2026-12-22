"""声（audio/）と映像を合わせて動画を作る。使い方: python3 videos/make.py x-wing"""
import functools, http.server, json, pathlib, subprocess, sys, tempfile, threading, time

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
NAME = sys.argv[1]
OUT = HERE / NAME / f"{NAME}.mp4"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

with tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *_): pass
        def do_POST(self):
            name = pathlib.PurePosixPath(self.path).name
            if name not in ("video.mp4", "done.json"):
                return self.send_error(404)
            (tmp / name).write_bytes(self.rfile.read(int(self.headers["Content-Length"])))
            self.send_response(204); self.end_headers()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    chrome = subprocess.Popen([CHROME, "--headless=new", f"--user-data-dir={tmp / 'profile'}", "--no-first-run", "--mute-audio",
                               f"http://127.0.0.1:{server.server_port}/videos/render.html?{NAME}"], stderr=subprocess.DEVNULL)
    done, limit = tmp / "done.json", time.time() + 240
    while not (done.exists() and done.stat().st_size) and time.time() < limit:
        time.sleep(0.3)
    chrome.terminate(); chrome.wait(); server.shutdown()
    info = json.loads(done.read_text()) if done.exists() else {"error": "時間切れ"}
    if "error" in info:
        raise SystemExit(info["error"])
    inputs, chain = [], []
    for n, s in enumerate(info["scenes"]):
        inputs += ["-i", str(HERE / NAME / "audio" / f"{n + 1:02}.mp3")]
        ms = round(s["voiceAt"] * 1000)
        chain.append(f"[{n + 1}]aresample=48000,adelay={ms}:all=1[a{n}]")
        print(f"{int(s['start'] // 60)}:{s['start'] % 60:04.1f} {s['title']}")
    total = info["frames"] / 30
    mix = "".join(f"[a{n}]" for n in range(len(chain)))
    graph = ";".join(chain) + f";{mix}amix=inputs={len(chain)}:normalize=0,apad=whole_dur={total},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[out]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp / "video.mp4"), *inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[out]",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), "-movflags", "+faststart", str(OUT)], check=True)
    print(f"{OUT.name} {total:.1f}秒")
