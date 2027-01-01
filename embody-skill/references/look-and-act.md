# Look and act

`look {lease_id, target?, tree?, max_edge?}` returns a JPEG (long edge ≤1024 phones and the simulator,
≤1280 desktops; `max_edge` 256-1568), `width`, `height`, `scale` and a `screenshot_id`.
Where the machine has a UI tree (android-emulator, real-android, macOS desktops) it adds a compact tree of interactive
and labelled nodes, each with a ref (@e1…). `tree: full` embeds the whole tree as JSON; `tree: none` skips it. On
macOS the tree is the frontmost app's windows, then the menu bar and the Dock.
`region {x, y, width, height}` (macOS) zooms into part of the screen at full resolution to read small text: in the
pixels of `screenshot_id`'s image, or screen points without one; act x,y on the zoomed image map back.
If a screen's tree cannot be read (the iPhone home screen), look still returns the screenshot with `tree_error`:
target by x,y. On a real iPhone the phone checks taps, long presses and swipes against its tree, so while the tree
cannot be read they are refused, x,y too, as BLOCKED_BY_POLICY rule unverified_target: open the app with
`app_control launch` (or device_control home), look, and retry; if it keeps refusing, tell the person.

`act {lease_id, screenshot_id, steps}`: 1-20 steps in order, stops at the first failure unless
`stop_on_error: false`. A step targets one of:
- `ref: "@e3"`: from the look whose `screenshot_id` you pass. Without that screenshot_id: INVALID_ARGUMENT.
  If the screen changed since that look, or an earlier step of this act touched the screen: REF_STALE → look again.
- `selector`: `text=Sign in`, `id=com.app:id/email`, `label=Close`. Resolved fresh at each step, so use selectors
  for every step after the first. Several matches: AMBIGUOUS_SELECTOR lists them. None: ELEMENT_NOT_FOUND.
- `x, y`: pixels of that look's image (the server maps them by scale). Needs `screenshot_id`;
  `space: "screen"` takes raw screen coordinates instead. The only way on machines without a tree.

Actions: tap (= left_click), double_tap (= double_click), long_press, right_click, swipe (= drag; to_x/to_y or
direction), scroll (direction, amount 1-20), type (text; with a target it taps first), key (enter, back, home, tab,
ctrl+s, cmd+a…), launch (app_id), move. Mark passwords and tokens `sensitive: true` on type steps.

Where there is a tree, act reports what changed (added/removed nodes) after a short settle; still verify with look.
When the tree cannot be read, act still runs x,y, key, type, swipe and launch steps and returns `settled: false`;
ref and selector steps fail with the tree's error.
`wait_for {text | gone}` needs a tree (≤30 s); `wait_for {stable_ms}` works on any machine. With
`target: "simulator"`, look, act and wait_for read and drive the iOS Simulator inside a macOS lease, its own tree included.
The screen and ui-tree resources are for viewing: to act, call look (refs from the ui-tree resource fail without a
look's screenshot_id).
`record {lease_id, action: "start", view?}` records the screen on the machine (desktops, the iOS Simulator with
`view: "simulator"` on a macOS lease, android-emulator, real phones) until `record {action: "stop"}`, an hour,
or the lease's end. The lease service keeps each recording as an MP4: stop answers its `url` (download it with the
same LambdaTest credentials, also after release), and lease_get lists them under `recordings`.

Per machine: the emulator has no double tap or move, and its long press has a fixed length; on macOS desktops swipe is a
drag (the button held from x,y to to_x,to_y), Linux has no drag, and desktops have no long press or horizontal scroll;
the simulator has no scroll (use swipe). Unsupported steps fail UNSUPPORTED_ON_MACHINE.
