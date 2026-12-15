# Study Desk

Use Node 24 or newer and Python 3.11–3.14. On Windows run Start Study Desk.cmd, then open 127.0.0.1 on port 5173. Alternatively install requirements.txt, run npm ci, npm run build and npm start. Run npm test for local tests.

## Local profiles

Create a username and password on this computer. Profiles separate study progress and connected folders. Only use this on a trusted machine. Passwords protect the app interface. Local files remain accessible to the operating system user. Use separate OS accounts for stronger isolation. Back up user-data and original materials before upgrading.

## Sources

A new checkout has no personal materials. In Connected folders, select a folder containing PDFs or XLSX files, assign its semester and refresh it after adding files. Use separate workbook copies per learner because workbook sync can write progress. For fresh profiles, place clean masters in the ignored templates folder before signup. Name them Semester 4.xlsx and so on. The app copies them once per new profile. Use one worksheet per subject with a header row containing Module, Syllabus topic group, Study status, Video — click to watch, Channel, Views at check and Duration. Put the video hyperlink on its title. Use minutes and seconds for duration.

## Optional sharing

Review and apply the migration under supabase/migrations to a dedicated project. Enable anonymous sign-ins with appropriate abuse limits. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local and rebuild. Never include privileged keys. Settings lets each local account connect its own cloud ID. Copy the recipient ID and grant read access for a semester. Only upload reviewed, clean files. Refresh shared files and choose Sync local copy for new items. Existing differing files are protected. Name new editions separately. Revocation stops future downloads. It cannot recall downloaded copies. Anonymous identities depend on the local session and have no password recovery. No personal progress is automatically uploaded.

## Updates

Enable GitHub notices in Settings. A successful initial check records the current main commit. Later changes appear on startup or within 15 minutes when the public API is available. Update manually after reviewing the changes. Stop the server, pull main, run npm ci and restart. Keep private files outside the tracked source tree.
