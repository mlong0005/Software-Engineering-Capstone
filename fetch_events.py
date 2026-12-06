# I've never used ics files before or typed in json, so I will be implementing the events information with AI.

import json
from zoneinfo import ZoneInfo
import requests
from icalendar import Calendar

ICS_URL = "https://minerlink.mst.edu/ical/mst/ical_mst.ics"
LOCAL_TZ = ZoneInfo("America/Chicago")

response = requests.get(ICS_URL, headers={"User-Agent": "Mozilla/5.0"})
cal = Calendar.from_ical(response.content)

events = []
for component in cal.walk():
    if component.name == "VEVENT":
        organizer = str(component.get("organizer", ""))
        if "Test Group" in organizer:
            continue

        start = component.get("dtstart").dt
        end = component.get("dtend").dt if component.get("dtend") else None

        if hasattr(start, "astimezone"):
            start = start.astimezone(LOCAL_TZ)
        if end and hasattr(end, "astimezone"):
            end = end.astimezone(LOCAL_TZ)

        location = str(component.get("location", "Campus / TBA")).strip()
        if location in ("-", "Sign in to download the location"):
            location = "See MinerLink for Location"

        has_time = hasattr(start, "hour")
        time_str = (
            f"{start.strftime('%I:%M %p')} - {end.strftime('%I:%M %p')}"
            if (has_time and end)
            else ("All Day" if not has_time else start.strftime("%I:%M %p"))
        )

        events.append({
            "title": str(component.get("summary", "Untitled Event")).strip(),
            "location": location,
            "date": start.strftime("%Y-%m-%d"),
            "time": time_str,
            "url": str(component.get("url", "event_details.html")),
            "image": "images/logo.png"
        })

with open("Frontend/events.json", "w", encoding="utf-8") as f:
    json.dump(events, f, indent=2)

print(f"Exported {len(events)} clean events to events.json")