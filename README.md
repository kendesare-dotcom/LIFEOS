# LIFE OS
Flip clock focus timer, session XP, calendar, and weekly project progress. Plain HTML, CSS and JavaScript. No framework, no server, no secrets.

## Put it online
1. Create a new empty GitHub repository.
2. Choose "uploading an existing file", drag in everything inside this folder (including `fonts`), and commit.
3. In Netlify: Add new project, Import an existing project, pick the repository, Deploy. `netlify.toml` supplies the build settings and writes your real address into the social tags, sitemap and robots.txt.
4. For the feedback form: in Netlify open Forms, enable form detection, then redeploy.

## Google Calendar sync (optional, about 10 minutes)
Without this, each calendar item still has an "Add to Google" link.
1. In console.cloud.google.com create a project and enable the **Google Calendar API**.
2. Set up the OAuth consent screen (External) and add your own email as a test user.
3. Credentials, Create credentials, OAuth client ID, type **Web application**. Under Authorized JavaScript origins add your site address, such as `https://your-site.netlify.app`.
4. Paste the client ID into `googleClientId` in `config.js` and commit. Do not paste the client secret anywhere.

While the Google app is in testing, only your listed test users can connect. Opening it to the public needs Google's verification.

## Analytics (optional)
Create a Google Analytics 4 web stream and paste its `G-...` ID into `gaId` in `config.js`. It loads only after a visitor accepts the cookie banner.

## Rules the app uses
- Light 20:10, Medium 40:10, Deep 60:15, or your own times.
- XP per task: 10, 13 or 15 by session length. XP per focused minute: 1, 1.25 or 1.5. Each habit tick: 5.
- Session difficulty: focus minutes + 10 for each task done. Under 40 is Easy, under 70 Medium, otherwise Hard.
- Project pie: hours logged since Monday divided by the weekly goal.

## Limits
- Data lives in one browser. It does not sync between devices (calendar items on Google do).
- A website cannot minimize itself. Starting the timer opens a floating timer window where the browser supports it (desktop Chrome and Edge; some phone browsers through video picture-in-picture).
- Reminders from LIFE OS only fire while the app is open. Google Calendar's own reminders fire regardless.
