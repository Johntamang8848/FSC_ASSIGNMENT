# Gym Workout Planner

A weekly workout planner built with plain HTML, CSS and vanilla JavaScript. No frameworks, libraries, build tools, fonts or server needed.

## Run it

1. Unzip the folder.
2. Open `index.html` in any modern browser (double-click it).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Layout, styling, responsive design |
| `script.js` | App logic, DOM rendering, events, localStorage |

## Features

- **Dashboard:** welcome message, scheduled and completed workouts, weekly completion bar, today's workout, current plan.
- **My Workouts:** create, edit, delete and start workouts. Each exercise has sets, reps, rest time and optional notes. Exercises can be reordered and removed.
- **Schedule:** assign a category (Chest, Back, Shoulders, Arms, Legs, Abs, Cardio, Rest Day) and an optional workout to each day, Monday to Sunday.
- **Exercise Library:** 23 predefined exercises with muscle group, equipment, difficulty and recommended sets and reps. Search, filter, and add to any workout.
- **Tracking:** tap set circles, record weight (kg) and reps, mark exercises complete, then finish or cancel the workout.
- **Progress:** total workouts, total sets, four-week consistency bars, and recent session history with logged weights.

## How to use

1. Go to **My Workouts** and create a workout (or add exercises from the **Exercise Library**).
2. Open **Schedule** and link workouts to days of the week.
3. On the **Dashboard**, press **Start workout** on today's card.
4. Tick sets, log weights, and press **Finish workout**.
5. Review stats in **Progress**.

## Data and privacy

Everything is saved in your browser's `localStorage` under the key `gymPlanner.v1`. Nothing is sent anywhere.

- Data stays on the same browser and device. Clearing site data removes it.
- If saved data is missing or corrupted, the app starts fresh.
- **Progress > Reset all data** clears everything after confirmation.
- Some browsers restrict `localStorage` for local `file://` pages in private mode. If saving fails, the app shows a message.

## Notes

- Click the avatar in the header to change your display name.
- On screens narrower than 760px the sidebar becomes a bottom navigation bar.
- Weekly progress counts a scheduled day as complete when you finish a workout on that day.
