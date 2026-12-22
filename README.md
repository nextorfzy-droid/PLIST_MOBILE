# PLIST + TAG Studio

Responsive static web workspace for editing Apple-style plist/mobileconfig XML and batch-renaming files in TAG.

## Files
- `index.html` — complete app shell and PLIST editor markup.
- `assets/css/main.css` — PLIST workspace styles and automatic/manual device layouts.
- `assets/js/plist.js` — plist parsing, editing and XML export logic.
- `assets/js/workspace.js` — tabs, device detection/toggle, VoiceControlCommands helper.
- `pages/tag.html` — TAG tool page.
- `assets/css/tag.css` — TAG styling and responsive layouts.
- `assets/js/tag.js` — TAG file rename/download logic.

## Device layout
The app detects mobile/desktop using mobile user-agent hints, viewport width and coarse pointer. The top-right control cycles `AUTO → MOBILE → PC → AUTO`. The selected override applies to both PLIST and TAG.

## Run locally
Serve this directory with any static HTTP server (recommended, because TAG is loaded in an iframe):

```bash
python -m http.server 8080
```

Open `http://localhost:8080`.

## VoiceControlCommands
The helper inserts a `VoiceControlCommands` Dictionary into the plist tree. Existing plist/XML/mobileconfig files can be imported with the PLIST import control and edited/exported. A custom key does not itself enable iOS Voice Control; compatibility depends on Apple's supported payload schema.

## Notes
- The background video uses the supplied Catbox URL and needs network access.
- Google Fonts are optional; local system fallbacks are defined.
- No backend or API key is required.


## Bản vá PC mode và TAG
- `index.html` khai báo trực tiếp `pages/tag.html` cho iframe TAG.
- `assets/js/workspace.js` có fallback gán src để tránh panel TAG trống.
- `assets/css/main.css` bổ sung layout PC riêng: toolbar ngang nhiều hàng, metadata 4 cột, khung workspace rộng.
- AUTO/MOBILE tiếp tục dùng bố cục responsive riêng.
