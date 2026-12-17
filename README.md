# Study Desk

Use Node 24 or newer and Python 3.11â€“3.14. On Windows run Start Study Desk.cmd, then open 127.0.0.1 on port 5173. Alternatively install requirements.txt, run npm ci, npm run build and npm start. Run npm test for local tests.

## Local profiles

Create a username and password on this computer. Profiles separate study progress and connected folders. Only use this on a trusted machine. Passwords protect the app interface. Local files remain accessible to the operating system user. Use separate OS accounts for stronger isolation. Back up user-data and original materials before upgrading.

## Sources

A new checkout has no personal materials. In Connected folders, select a folder containing PDFs or XLSX files, assign its semester and refresh it after adding files. Use separate workbook copies per learner because workbook sync can write progress. For fresh profiles, place clean masters in the ignored templates folder before signup. Name them Semester 4.xlsx and so on. The app copies them once per new profile. Use one worksheet per subject with a header row containing Module, Syllabus topic group, Study status, Video â€” click to watch, Channel, Views at check and Duration. Put the video hyperlink on its title. Use minutes and seconds for duration.

## Private library

This checkout contains no project credentials or study resources. A library administrator can configure the server with STUDY_LIBRARY_CONFIG pointing to a private JSON file outside the source tree. It holds url (the deployed desk-library endpoint) and read (a 32-byte random hex token). Only the publisher installation receives a separate write token. Never distribute that file or put credentials in version control.

Apply both migrations in order. Deploy the Edge Function with the SHA-256 hex digests of the separate random tokens substituted for the two placeholders at deployment time. The function authenticates requests with the library key. No Google or anonymous account is needed. Restrict access to trusted installations. Rotate keys by redeploying and updating the local configuration.

Settings → Source library checks for new PDF and XLSX files on sign-in, on returning to the tab and every three minutes while visible. Each profile gets a local copy. A different edition needs a different filename. Existing edits are preserved. Progress and private folders do not upload. Publishers can add reviewed files in Settings. The first profile of the original installation retains its existing worksheets.

## Updates

Enable GitHub notices in Settings. A successful initial check records the current main commit. Later changes appear on startup or within 15 minutes when the public API is available. Update manually after reviewing the changes. Stop the server, pull main, run npm ci and restart. Keep private files outside the tracked source tree.

### Windows launch options
Extract to a permanent folder. Run **Enable Startup.cmd** once to set up dependencies and add a per-user sign-in shortcut and a **Study Desk Class** desktop shortcut. The local server starts silently at login. Open the desktop shortcut whenever needed. Run the setup again after moving the folder.

For manual use, run **Start Study Desk.cmd** for setup and **Run Study Desk.vbs** to reopen. **Disable Startup.cmd** removes the sign-in shortcut. **Stop Study Desk.cmd** stops this installation. Close the browser after saving before stopping. Check `.cache/startup.log` if startup fails.
