"""Wasa.com prototype backend: Flask + SQLite. Run: python app.py  ->  http://localhost:5000"""
import os, sqlite3, time, uuid
from flask import Flask, g, jsonify, request, send_file, send_from_directory, abort

BASE = os.path.dirname(os.path.abspath(__file__))
UPLOADS = os.path.join(BASE, "uploads")
DB_PATH = os.path.join(BASE, "wasa.db")
EST_KES_PER_1000_VIEWS = 50          # DEMO rate for the studio estimate. Change freely.
ALLOWED = {".mp4", ".mov", ".webm", ".m4v"}
SAMPLES = ["https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
           "https://www.w3schools.com/html/mov_bbb.mp4"]
DEMO = [  # (title, channel, category, short?)
    ("Sunrise Beats: Afrobeats Mix for the Morning", "Sunrise Beats", "afrobeats", 0),
    ("Nairobi Street Food Walk", "Mtaani Eats", "food", 0),
    ("Start a Small Business with KES 5,000", "Hustle Hub", "education", 0),
    ("Bongo Flava Dance Practice", "Pwani Dancers", "bongo", 1),
    ("Mama Finds My Phone (Comedy Skit)", "Kicheko Studio", "comedy", 1),
    ("Build a Website on Your Phone", "Code Savanna", "tech", 0),
]

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 500 * 1024 * 1024   # 500 MB per upload


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_):
    d = g.pop("db", None)
    if d:
        d.close()


def init_db():
    os.makedirs(UPLOADS, exist_ok=True)
    c = sqlite3.connect(DB_PATH)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS videos(id INTEGER PRIMARY KEY, title TEXT, descr TEXT, channel TEXT,
      category TEXT, visibility TEXT DEFAULT 'Public', src TEXT, thumb TEXT, duration REAL DEFAULT 0,
      is_short INTEGER DEFAULT 0, views INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, created REAL);
    CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY, video_id INTEGER, name TEXT, text TEXT, created REAL);
    CREATE TABLE IF NOT EXISTS view_log(video_id INTEGER, ts REAL);""")
    if not c.execute("SELECT 1 FROM videos").fetchone():
        for i, (t, ch, cat, sh) in enumerate(DEMO):
            c.execute("INSERT INTO videos(title,descr,channel,category,src,duration,is_short,created) VALUES(?,?,?,?,?,?,?,?)",
                      (t, "Demo video (sample clip).", ch, cat, SAMPLES[i % 2], 20 if sh else 120, sh, time.time() - i * 86400))
    c.commit(); c.close()


def vid(r):
    d = dict(r)
    d["mine"] = d["channel"] == "You"
    return d


@app.get("/")
def home():
    return send_file(os.path.join(BASE, "templates", "index.html"))


@app.get("/media/<path:name>")
def media(name):
    return send_from_directory(UPLOADS, name, conditional=True)   # supports HTTP Range (seek/resume)


@app.get("/api/videos")
def list_videos():
    rows = db().execute("SELECT * FROM videos WHERE visibility='Public' ORDER BY created DESC").fetchall()
    return jsonify([vid(r) for r in rows])


@app.get("/api/videos/<int:vid_id>")
def get_video(vid_id):
    r = db().execute("SELECT * FROM videos WHERE id=?", (vid_id,)).fetchone() or abort(404)
    cm = db().execute("SELECT name,text,created FROM comments WHERE video_id=? ORDER BY created DESC", (vid_id,)).fetchall()
    return jsonify({**vid(r), "comments": [dict(x) for x in cm]})


@app.post("/api/videos/<int:vid_id>/view")
def add_view(vid_id):
    d = db()
    d.execute("UPDATE videos SET views=views+1 WHERE id=?", (vid_id,))
    d.execute("INSERT INTO view_log VALUES(?,?)", (vid_id, time.time()))
    d.commit()
    return jsonify(ok=True)


@app.post("/api/videos/<int:vid_id>/like")
def like(vid_id):
    delta = 1 if (request.json or {}).get("delta", 1) > 0 else -1
    d = db()
    d.execute("UPDATE videos SET likes=MAX(0,likes+?) WHERE id=?", (delta, vid_id))
    d.commit()
    return jsonify(likes=d.execute("SELECT likes FROM videos WHERE id=?", (vid_id,)).fetchone()[0])


@app.post("/api/videos/<int:vid_id>/comments")
def comment(vid_id):
    j = request.json or {}
    name, text = (j.get("name") or "Guest").strip()[:40], (j.get("text") or "").strip()[:500]
    if not text:
        abort(400)
    d = db()
    d.execute("INSERT INTO comments(video_id,name,text,created) VALUES(?,?,?,?)", (vid_id, name, text, time.time()))
    d.commit()
    return jsonify(name=name, text=text, created=time.time())


@app.post("/api/upload")
def upload():
    f = request.files.get("file")
    title = (request.form.get("title") or "").strip()
    if not f or not title:
        return jsonify(error="Choose a video and add a title."), 400
    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in ALLOWED:
        return jsonify(error="Use MP4, MOV, WEBM or M4V."), 400
    name = uuid.uuid4().hex + ext
    f.save(os.path.join(UPLOADS, name))
    thumb = None
    t = request.files.get("thumb")
    if t:
        thumb = uuid.uuid4().hex + ".jpg"
        t.save(os.path.join(UPLOADS, thumb))
    dur = float(request.form.get("duration") or 0)
    d = db()
    cur = d.execute("INSERT INTO videos(title,descr,channel,category,visibility,src,thumb,duration,is_short,created) VALUES(?,?,?,?,?,?,?,?,?,?)",
                    (title[:150], (request.form.get("descr") or "")[:2000], "You", request.form.get("category", "education"),
                     request.form.get("visibility", "Public"), "/media/" + name, "/media/" + thumb if thumb else None,
                     dur, 1 if 0 < dur <= 60 else 0, time.time()))
    d.commit()
    return jsonify(id=cur.lastrowid)


@app.get("/api/studio")
def studio():
    d = db()
    mine = [dict(r) for r in d.execute("SELECT * FROM videos WHERE channel='You' ORDER BY created DESC")]
    ids = [m["id"] for m in mine]
    weekly = []
    for i in range(6, -1, -1):
        start = time.mktime(time.localtime(time.time() - i * 86400)[:3] + (0, 0, 0, 0, 0, -1))
        n = 0
        if ids:
            q = ",".join("?" * len(ids))
            n = d.execute(f"SELECT COUNT(*) FROM view_log WHERE video_id IN ({q}) AND ts>=? AND ts<?", ids + [start, start + 86400]).fetchone()[0]
        weekly.append({"day": time.strftime("%a", time.localtime(start)), "count": n})
    views = sum(m["views"] for m in mine)
    comments = d.execute(f"SELECT COUNT(*) FROM comments WHERE video_id IN ({','.join('?'*len(ids)) or 'NULL'})", ids).fetchone()[0]
    return jsonify(videos=mine, views=views, likes=sum(m["likes"] for m in mine), comments=comments,
                   weekly=weekly, est_kes=round(views / 1000 * EST_KES_PER_1000_VIEWS, 2))


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
