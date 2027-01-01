# Desktop VMs (macos-…, ubuntu)

`exec {lease_id, command, cwd?, env?, timeout_seconds?}` runs a shell command as the lease user (also on
android-emulator). Default timeout 60 s, at most 600 s; `timed_out` says when it hit it. stdout/stderr over
20,000 characters keep the end (`truncated: true`). Never retried: a lost response may still have run the command,
so check the machine's state before running it again.
It can change or delete anything on the machine. A long job: detach it in the command
(`nohup … > ~/out.log 2>&1 &`) and read the file later. Put secrets in `env` or mark `sensitive: true`.

`file_transfer`:
- `push {remote_path, content | content_base64}`; `url` is NOT_AVAILABLE: download with exec `curl -fLo`.
- `pull {remote_path}`: inline up to 256 KB (text as content, binary as content_base64);
  a bigger file on macOS: `pull {remote_path, offset, length}` in parts of at most 262144 bytes (next_offset says
  where the next one starts), or run `lt-agent files pull` locally; on Linux and the emulator,
  split it with exec (`split -b 262144 <file> <file>.part-`) and pull each part.
- `list {remote_path}` (default ~). `~` is the lease user's home.
- `stat`, `delete {recursive?}`, `move {to_path}`, `mkdir` (with parents) on remote_path; macOS only (Linux and the emulator: exec).

Screen and input: look returns ≤1280 px. On macOS it adds the desktop's accessibility tree, so act targets refs (@e3)
and selectors (text=Save, label=…) as on Android, or x,y with the screenshot_id where an element has no label (a canvas,
a game), and `app_control {action: "windows"}` lists every app's windows (title, frame, focused). Linux has no tree:
act targets x,y with the screenshot_id.
Desktop actions: left_click, right_click, double_click, move, drag (to_x, to_y; macOS), scroll up/down, type, key ("ctrl+s",
"cmd+a", "enter"). No long press or horizontal scroll (UNSUPPORTED_ON_MACHINE); device_control home/back is for phones.
Typing goes key by key (about 60 ms a character, sent 200 characters per request): for long text, write a file
with file_transfer or use exec instead. Phone buttons: use `key` steps.

macOS GUI apps: start them with exec `open -a <App>` or `open <path>/<App>.app`. An app binary run straight from
exec stays behind Finder, and keys you type go to Finder with no error; check the menu bar names the app before typing.
Linux: no app install; `open_url` is NOT_AVAILABLE (exec `xdg-open '<url>'`). Logs: exec `journalctl --user -n 200`
(Linux), `log show --last 5m --style compact` (macOS). `logs` source app, system and crash are NOT_AVAILABLE on desktops.
A macOS lease also runs the iOS Simulator (see the simulator topic).
