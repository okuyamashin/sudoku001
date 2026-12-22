"""台本を ElevenLabs で声にする。キーは環境変数か some020/.env から読み、表示も保存もしない。
使い方: python3 videos/tts.py x-wing [作り直す場面の番号 ...]"""
import base64, json, os, pathlib, subprocess, sys, urllib.error, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
VOICE, MODEL = "j210dv0vWm7fCknyQpbA", "eleven_v4"  # Hinata

def key():
    if os.environ.get("ELEVENLABS_API_KEY"):
        return os.environ["ELEVENLABS_API_KEY"]
    for line in (HERE.parents[1] / "some020/.env").read_text().splitlines():
        if line.startswith("ELEVENLABS_API_KEY="):
            return line.split("=", 1)[1].strip().strip("\"'")
    raise SystemExit("ELEVENLABS_API_KEY がありません")

folder = HERE / sys.argv[1]
script = "const { scenes, speak } = await import(process.argv[1]); console.log(JSON.stringify(scenes.map((s) => speak(s.say))));"
texts = json.loads(subprocess.run(["node", "--input-type=module", "-e", script, str(folder / "scenes.js")], check=True, capture_output=True, text=True).stdout)
redo = {int(n) for n in sys.argv[2:]}
out = folder / "audio"
out.mkdir(exist_ok=True)
for n, text in enumerate(texts, 1):
    mp3 = out / f"{n:02}.mp3"
    if mp3.exists() and n not in redo:
        continue
    body = {"text": text, "model_id": MODEL, "language_code": "ja", "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128",
                                 json.dumps(body).encode(), {"xi-api-key": key(), "Content-Type": "application/json"})
    try:
        res = json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"場面{n}: {e.code} {e.read()[:300]!r}")
    mp3.write_bytes(base64.b64decode(res["audio_base64"]))
    al = res["alignment"]
    (out / f"{n:02}.json").write_text(json.dumps({"text": text, "chars": al["characters"], "starts": al["character_start_times_seconds"], "ends": al["character_end_times_seconds"]}, ensure_ascii=False))
    print(n, len(text), "文字", round(al["character_end_times_seconds"][-1], 2), "秒", flush=True)
