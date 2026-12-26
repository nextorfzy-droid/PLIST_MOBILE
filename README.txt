ATELIER — PLIST + TAG WORKSPACE (SINGLE HTML)
================================================
Open index.html. PLIST and TAG markup are embedded inside index.html; there are no separate tool HTML pages.

Files:
- index.html: the only HTML document, containing both tool views as inert templates.
- app.css / app.js: workspace shell, navigation and lazy iframe view loading.
- plist.css / plist.js: PLIST editor.
- tag.css / tag.js: TAG rename/export tool.

Performance:
- Only the selected tool view is mounted in the workspace iframe.
- Video uses metadata preload instead of eagerly downloading the full media.
- Large PLIST values show a short 48-character excerpt; click it to open the full editor.
- Tree display retains incremental paging (80 items at a time) and collapsed child branches.
- Files above 25 MB show a performance warning; files above 100 MB require an extra confirmation.

Important limitation:
A 100 MB XML file can require several times that amount of RAM because the browser must hold the text, parsed XML DOM, and editor data. This update reduces rendering and initial loading work, but cannot guarantee smooth parsing of every 100 MB file on low-memory phones. For very large files, use a device with more RAM or split the file before editing.

Deployment:
Upload all seven files together, preserving their names and relative paths. Publish index.html as the site entry point.
