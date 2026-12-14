# LIFE OS
Flip clock focus timer, session XP, calendar, and weekly project progress. Plain HTML, CSS and JavaScript. No framework, no server, no secrets.

## Put it online
1. Create a new empty GitHub repository.
2. Choose "uploading an existing file", drag in everything inside this folder (including `fonts`), and commit.
3. In Netlify: Add new project, Import an existing project, pick the repository, Deploy. `netlify.toml` supplies the build settings and writes your real address into the social tags, sitemap and robots.txt.
4. For the feedback form: in Netlify open Forms, enable form detection, then redeploy.

## Google sign-in (about 10 minutes, done once by you)
You create one client ID for your site. Everyone then signs in with their own Google account and sees only their own calendar.

1. Go to https://console.cloud.google.com and create a project.
2. Search for **Google Calendar API** and press Enable.
3. Open **Google Auth Platform**, press Get started, enter the app name (LIFE OS) and your email, and choose audience **External**.
4. Under **Clients**, Create client, type **Web application**. Under Authorized JavaScript origins add your exact site address, such as `https://your-site.netlify.app` (no slash at the end). Leave redirect URIs empty.
5. Copy the client ID (it ends in `.apps.googleusercontent.com`). In GitHub open `config.js`, press the pencil, paste it between the quotes of `googleClientId`, and commit. Do not copy the client secret.
6. Choose who can sign in, under **Audience**:
   - Just you and people you pick: stay in Testing and add their Gmail addresses as test users.
   - Anyone: press **Publish app**. People see an "unverified app" warning and there is a limit of 100 users until Google verifies the app (submit it under Verification Center).

Signing in syncs the calendar only. Subjects, tasks and habits stay in each browser. Without a client ID, each calendar item still has an "Add to Google" link.

## Analytics (optional)
Create a Google Analytics 4 web stream and paste its `G-...` ID into `gaId` in `config.js`. It loads only after a visitor accepts the cookie banner.

## Rules the app uses
- Light 20:10, Medium 40:10, Deep 60:15, or your own times.
- Task and habit difficulty comes from time spent: under 30 min Easy (10 XP), 30 to 89 Medium (25), 90+ Hard (50). XP per focused minute: 1, 1.25 or 1.5. 
- Closing the app pauses the timer; reopening shows the same time and page.
- Subject pie: hours logged since Monday divided by the weekly goal.

## Limits
- Data lives in one browser. It does not sync between devices (calendar items on Google do).
- A website cannot minimize itself. Starting the timer opens a floating timer window where the browser supports it (desktop Chrome and Edge; some phone browsers through video picture-in-picture).
- Alarms and reminders from LIFE OS only ring while the app is open, and follow the device volume. Google Calendar's own reminders fire regardless.
