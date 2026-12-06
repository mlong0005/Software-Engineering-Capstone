# Creating a new virtual environment! 

# NOTE: You must do the following steps in the terminal
#       to set up the virtual environment and install dependencies.
#       The program will not function properly without these steps.

# Create the VM --> Run a new terminal
# This takes a while!
python -m venv .venv

# Activate the VM (This one is for Windows):
.venv\Scripts\activate

# Install Python dependencies:
pip install -r requirements.txt

# You may need up update pip! (It may give you instructions):
python.exe -m pip install --upgrade pip

# Fetch the latest events from MinerLink:
# Please include the events.json file when updating the git repostory so we can have an updated events to look at!
python fetch_events.py

# When you are done testing, you can deactivate the VM like this:
deactivate





# Haley also mentioned for the Microsoft API stuff you should install npm
# I had to go download Node.js on my device, you might not have to!

# Install Node dependencies:
npm install

# This is for running the website:
npm run dev