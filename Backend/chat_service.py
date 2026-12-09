"""Source-based question answering; no external AI key or paid model required."""
import json
import re
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).parent
CATALOG = 'https://catalog.mst.edu/undergraduate/degreeprogramsandcourses/'
MAJORS = {
    'Computer Science': ('computerscience', 'The B.S. requires at least 127 credit hours. Computer science courses used for the degree, COMP ENG 2210 and the required ethics elective must be passed with a C or better.'),
    'Computer Engineering': ('computerengineering', 'The B.S. requires at least 128 credit hours, including computer engineering, electrical engineering and computer science coursework.'),
    'Mechanical Engineering': ('mechanicalengineering', 'The B.S. requires at least 128 credit hours, including mechanics, thermodynamics, fluid mechanics, design and technical electives.'),
    'Electrical Engineering': ('electricalengineering', 'The B.S. requires at least 128 credit hours, with engineering foundations and electrical engineering coursework.'),
} # For majors not listed, the chatbot service links the user to the undergraduate catalogue
STOP = {'a','an','the','my','i','can','how','what','where','is','are','to','for','of','in','do','get','help','s','t','and','at','on','with','university','missouri','mst'}


def words(text):
    return set(re.findall(r"[a-z0-9']+", text.lower())) - STOP


def answer_question(question, major, events):
    question_words = words(question)
    normalized = ' '.join(re.findall(r'[a-z0-9]+', question.lower()))
    explicit = [m for m in MAJORS if m.lower() in normalized]
    if not explicit and re.search(r'\b(comp sci|cs)\b', normalized):
        explicit = ['Computer Science']
    selected = explicit[0] if len(explicit) == 1 else (major if not explicit and major in MAJORS else None)
    academic = {'degree','degrees','major','majors','requirements','requirement','credits','credit','curriculum','courses','course','graduation','prerequisites','electives','minor'}
    if (explicit or question_words & academic) and not question_words & {'registration','register','transcript','tutoring','tutor','room','rooms','scholarship','scholarships','financial','aid','classroom','classrooms','events','event'}:
        if selected:
            slug, summary = MAJORS[selected]
            return {'answer': f'{selected}: {summary} For exact courses, prerequisites, electives and graduation rules, consult your applicable catalog year and advisor. I cannot verify individual degree audits.', 'source': CATALOG + slug + '/', 'reviewed': '2026-12-08'}
        return {'answer':'The undergraduate catalog lists degree requirements by program. Select a supported major above or use the official degree list for other programs. Your catalog year determines the applicable requirements.', 'source': CATALOG, 'reviewed':'2026-12-08'}
    if question_words & {'events','event','activities'} and not question_words & {'reserve','reservation','room','rooms','classroom','venue'}:
        today = datetime.now(ZoneInfo('America/Chicago')).date().isoformat()
        upcoming = sorted((e for e in events() if e.get('date','') >= today), key=lambda e:e['date'])[:5]
        return {'answer':'Here are upcoming events from the local MinerLink snapshot. Visit MinerLink for the latest listings and registration.', 'source':'https://minerlink.mst.edu/', 'events':upcoming}
    records = json.loads((ROOT/'campus.json').read_text(encoding='utf-8'))
    scored = [(len(question_words & words(r['keywords'])), r) for r in records]
    # Explicit room systems outrank generic words such as booking or reservation
    if question_words & {'outlook','exchange','oasis','huddle','zoom'}:
        return next({k:v for k,v in r.items() if k!='keywords'} for r in records if r['keywords'].startswith('outlook '))
    if question_words & {'classroom','classrooms','25live','academic'} and question_words & {'room','rooms','classroom','classrooms','reserve','reservation','25live'}:
        return next({k:v for k,v in r.items() if k!='keywords'} for r in records if r['keywords'].startswith('room reserve'))
    if question_words & {'library','libcal'} or ('study' in question_words and question_words & {'room','rooms','space','spaces'}):
        return next({k:v for k,v in r.items() if k!='keywords'} for r in records if r['keywords'].startswith('library '))
    score, record = max(scored, key=lambda pair:pair[0])
    # Refuse to invent an answer when no meaningful keyword matches
    if score == 0:
        return {'answer':'I could not find verified S&T information for that question. Try asking about a specific campus service or visit the university website.', 'source':'https://www.mst.edu/'}
    result = {k:v for k,v in record.items() if k!='keywords'}
    return result
