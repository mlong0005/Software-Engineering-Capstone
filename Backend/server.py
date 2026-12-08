import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, origins=['http://localhost:3000', 'http://127.0.0.1:3000'])
ROOT = Path(__file__).resolve().parent.parent
DB = Path(__file__).with_name('orebit.db')


def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    return db


def init_db():
    with connect() as db:
        db.execute('''CREATE TABLE IF NOT EXISTS reservations (
            id INTEGER PRIMARY KEY, room TEXT NOT NULL, owner TEXT NOT NULL,
            title TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending')''')


def graph(path, token, data=None):
    req = Request('https://graph.microsoft.com/v1.0' + path,
                  data=json.dumps(data).encode() if data is not None else None,
                  headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    with urlopen(req, timeout=15) as response:
        return json.load(response)


def token():
    value = request.headers.get('Authorization', '')
    return value[7:] if value.startswith('Bearer ') else ''


def campus_user():
    user = graph('/me', token())
    email = user.get('userPrincipalName', '').lower()
    if email.endswith(('@mst.edu', '@umsystem.edu')):
        return user.get('id')
    return None


def dates(data):
    start = datetime.fromisoformat(data['start'].replace('Z', '+00:00'))
    end = datetime.fromisoformat(data['end'].replace('Z', '+00:00'))
    if start.tzinfo is None or end.tzinfo is None or end <= start:
        raise ValueError('Use timezone-aware dates and an end after start.')
    return start.astimezone(timezone.utc).isoformat(), end.astimezone(timezone.utc).isoformat()


def events():
    path = ROOT / 'Frontend' / 'events.json'
    return json.loads(path.read_text(encoding='utf-8'))


@app.errorhandler(HTTPError)
def graph_error(error):
    return jsonify(error='Microsoft Graph request failed', graphStatus=error.code), 502


@app.errorhandler(URLError)
def network_error(error):
    return jsonify(error='External service unavailable'), 503


@app.get('/api/events')
def get_events():
    q = request.args.get('q', '').lower()
    return jsonify([e for e in events() if q in e['title'].lower()])


@app.get('/api/rooms')
def rooms():
    if not token():
        return jsonify(error='Microsoft Graph access token required'), 401
    if not campus_user():
        return jsonify(error='University account required'), 403
    result = graph('/places/microsoft.graph.room', token())
    return jsonify(result)


def schedule(room, start, end):
    return graph('/me/calendar/getSchedule', token(), {
        'schedules': [room], 'startTime': {'dateTime': start[:19], 'timeZone': 'UTC'},
        'endTime': {'dateTime': end[:19], 'timeZone': 'UTC'}, 'availabilityViewInterval': 15})


@app.post('/api/availability')
def availability():
    if not token():
        return jsonify(error='Microsoft Graph access token required'), 401
    if not campus_user():
        return jsonify(error='University account required'), 403
    try:
        data = request.get_json() or {}
        start, end = dates(data)
        return jsonify(schedule(data['room'], start, end))
    except (KeyError, ValueError):
        return jsonify(error='Room and valid start/end required'), 400


@app.post('/api/reservations')
def reserve():
    if not token():
        return jsonify(error='Microsoft Graph access token required'), 401
    try:
        data = request.get_json() or {}
        start, end = dates(data)
        room, title = data['room'].strip().lower(), data['title'].strip()
        if not room or not title:
            raise ValueError()
    except (KeyError, ValueError, AttributeError):
        return jsonify(error='Room, title and valid start/end required'), 400
    owner = campus_user()
    if not owner:
        return jsonify(error='University account required'), 403
    result = schedule(room, start, end).get('value', [])
    if not result or result[0].get('error') or not result[0].get('availabilityView'):
        return jsonify(error='Room availability could not be verified'), 503
    if any(c != '0' for c in result[0]['availabilityView']):
        return jsonify(error='Room is not available'), 409
    with connect() as db:
        db.execute('BEGIN IMMEDIATE')
        conflict = db.execute("SELECT id FROM reservations WHERE room=? AND status IN ('pending','approved','confirmed') AND start < ? AND end > ?", (room, end, start)).fetchone()
        if conflict:
            return jsonify(error='Reservation conflict'), 409
        cursor = db.execute('INSERT INTO reservations(room,owner,title,start,end) VALUES(?,?,?,?,?)', (room, owner, title, start, end))
        return jsonify(id=cursor.lastrowid, status='pending'), 201


@app.get('/api/reservations')
def reservations():
    if not token():
        return jsonify(error='Microsoft Graph access token required'), 401
    owner = campus_user()
    if not owner:
        return jsonify(error='University account required'), 403
    with connect() as db:
        return jsonify([dict(row) for row in db.execute('SELECT * FROM reservations WHERE owner=?', (owner,))])


@app.post('/api/reservations/<int:reservation_id>/cancel')
def cancel(reservation_id):
    if not token():
        return jsonify(error='Microsoft Graph access token required'), 401
    owner = campus_user()
    if not owner:
        return jsonify(error='University account required'), 403
    with connect() as db:
        changed = db.execute("UPDATE reservations SET status='cancelled' WHERE id=? AND owner=? AND status='pending'", (reservation_id, owner)).rowcount
    return (jsonify(status='cancelled'), 200) if changed else (jsonify(error='Pending reservation not found'), 404)


@app.post('/api/chat')
def chat():
    import re
    data = request.get_json(silent=True) or {}
    question = str(data.get('question', '')).strip().lower()
    if not question or len(question) > 1000:
        return jsonify(error='Enter a question of up to 1000 characters'), 400
    words = set(re.findall(r"[a-z0-9']+", question))
    records = json.loads(Path(__file__).with_name('campus.json').read_text())
    ranked = sorted(records, key=lambda r: len(words & set(r['keywords'].split())), reverse=True)
    matches = [r for r in ranked if words & set(r['keywords'].split())]
    if not matches:
        return jsonify(answer='I could not find verified S&T information for that question.', source='https://www.mst.edu/')
    best = matches[0]
    result = {k: v for k, v in best.items() if k != 'keywords'}
    if words & {'events', 'event', 'activities'} and not words & {'reserve', 'reservation', 'room'}:
        from zoneinfo import ZoneInfo
        today = datetime.now(ZoneInfo('America/Chicago')).date().isoformat()
        result['events'] = sorted((e for e in events() if e['date'] >= today), key=lambda e: e['date'])[:5]
    return jsonify(result)


# Local demonstration only. Never uses Microsoft Graph or the real database.
DEMO_ROOMS = {'demo-a': 'Demo Study Room A', 'demo-b': 'Demo Study Room B',
              'demo-c': 'Demo Meeting Room C'}


def demo_db():
    db = sqlite3.connect(Path(__file__).with_name('orebit_demo.db'), timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("CREATE TABLE IF NOT EXISTS reservations (id INTEGER PRIMARY KEY, room TEXT, title TEXT, start TEXT, end TEXT, status TEXT DEFAULT 'pending')")
    return db


def demo_conflict(db, room, start, end):
    return db.execute("SELECT id FROM reservations WHERE room=? AND status='pending' AND start < ? AND end > ?", (room, end, start)).fetchone()


@app.route('/api/demo/<path:action>', methods=['GET', 'POST'])
def demo(action):
    if os.environ.get('OREBIT_DEMO') != '1' or request.remote_addr not in ('127.0.0.1', '::1'):
        return jsonify(error='Local demo mode is disabled'), 404
    if action == 'rooms' and request.method == 'GET':
        return jsonify(value=[{'emailAddress': key, 'displayName': name} for key, name in DEMO_ROOMS.items()])
    with demo_db() as db:
        if action == 'reservations' and request.method == 'GET':
            return jsonify([dict(row) for row in db.execute('SELECT * FROM reservations ORDER BY id DESC')])
        if request.method == 'POST' and action in ('availability', 'reservations'):
            try:
                data = request.get_json() or {}
                start, end = dates(data)
                room = data['room']
                if room not in DEMO_ROOMS:
                    raise ValueError()
                title = data.get('title', '').strip()
                if action == 'reservations' and not title:
                    raise ValueError()
            except (KeyError, ValueError, TypeError, AttributeError):
                return jsonify(error='Select a demo room, valid dates and a title for requests'), 400
            db.execute('BEGIN IMMEDIATE')
            conflict = demo_conflict(db, room, start, end)
            if action == 'availability':
                return jsonify(value=[{'availabilityView': '2' if conflict else '0'}])
            if conflict:
                return jsonify(error='Demo reservation conflict'), 409
            cursor = db.execute('INSERT INTO reservations(room,title,start,end) VALUES(?,?,?,?)', (room,title,start,end))
            return jsonify(id=cursor.lastrowid, status='pending'), 201
        if request.method == 'POST' and action.startswith('reservations/') and action.endswith('/cancel'):
            parts = action.split('/')
            if len(parts) == 3 and parts[1].isdigit():
                changed = db.execute("UPDATE reservations SET status='cancelled' WHERE id=? AND status='pending'", (int(parts[1]),)).rowcount
                return (jsonify(status='cancelled'), 200) if changed else (jsonify(error='Pending demo reservation not found'), 404)
    return jsonify(error='Unknown demo action'), 404


init_db()
if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000)
