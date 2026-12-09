# Running Ore-Bit Connect

Run these commands from the project root in VS Code (Windows PowerShell).

## Initial setup (once). In powershell:

python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -r Backend/requirements.txt
npm install


## Run the website using two powershell terminals:

# Terminal 1 (backend):

.\.venv\Scripts\Activate.ps1
python Backend/server.py

# Terminal 2 (frontend):

npm run dev

# Open http://localhost:3000/ and "select Continue without Microsoft (testing only)."
# Keep both terminals running. Press Ctrl+C in each to stop.

## Update events (optional)

# With the virtual environment activated, run `python fetch_events.py` from the project root. Include the updated `Frontend/events.json` when committing refreshed events.

## Prototype limitations

# Microsoft Authentication: Without express permission from the S&T campus, we are unable to implement a UMSystem login. For testing purposes, we implemented a button to bypass the microsoft authentication and access the homepage.
# Chatbot: The chatbot is currently an intelligent FAQ system which does not use generative AI or access live webpages. This means that if the information is not in the system, it directs the user to the MST website. In the future, our goal is to look into implementing a true generative chatbot.
# Room Reservation: Without logging in with an S&T Microsoft account, users are unable to actually book rooms through Ore-Bit Connect. Our server checks availability and stores reservations, but does not reserve the room through Outlook. 
# Events: Similarly, without an official S&T account, users cannot directly sign up for events through Ore-Bit Connect. Instead, each event has a link to the MinerLink listing to allow for easy access despite being unable to login.

