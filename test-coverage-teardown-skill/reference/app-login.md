# An app behind a login

Use this only when the user said the site is theirs, the flows need a sign-in, and they are on a TestMu AI account.

1. Create a variables file under `.testmuai/variables/` with empty `user` and `pass` entries, the password marked as a secret. Ask the user to fill it in on their machine, and wait. Never ask for credentials in chat and never print them. The Kane CLI skill's `references/setup-and-config.md` has the file format; where it differs from this file, it wins.
2. Add one line to the notes you pass to Kane in Step 2: "Flows start signed in as {{user}}." Do not put the values in the notes.
3. In the saved test files, the sign-in step uses `{{user}}` and `{{pass}}`. Check that no file contains the real values before you run anything.
4. If the sign-in fails on the first run, stop the batch, give Kane's reason, and offer the public-pages teardown instead.

This is the one place where a case may write data: signing in. Everything else in ground rule 1 still holds unless the user says the app is a test environment and asks for more.
