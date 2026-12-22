
(() => {
  const dropEl      = document.getElementById('drop');
  const inputEl     = document.getElementById('fileInput');
  const listSection = document.getElementById('listSection');
  const listEl      = document.getElementById('list');
  const emptyExport = document.getElementById('emptyExport');
  const exportPanel = document.getElementById('exportPanel');
  const countEl     = document.getElementById('count');
  const statusBadge = document.getElementById('statusBadge');
  const clearBtn    = document.getElementById('clear');
  const exportTxtBtn= document.getElementById('exportTxt');
  const dlAllBtn    = document.getElementById('downloadAll');
  const videoEl     = document.getElementById('bgVideo');
  const frameCap    = document.getElementById('frameCap');

  const items = [];

  /* ================= VIDEO ================= */
  videoEl.muted = true;
  videoEl.defaultMuted = true;
  videoEl.playsInline = true;
  videoEl.loop = true;
  videoEl.autoplay = true;
  videoEl.setAttribute('muted', '');
  videoEl.setAttribute('playsinline', '');
  videoEl.setAttribute('webkit-playsinline', '');

  function forcePlay(){
    videoEl.muted = true;
    const p = videoEl.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  forcePlay();
  videoEl.addEventListener('loadedmetadata', forcePlay);
  videoEl.addEventListener('loadeddata', () => { frameCap.hidden = true; forcePlay(); });
  videoEl.addEventListener('canplay', forcePlay);
  videoEl.addEventListener('playing', () => { frameCap.hidden = true; });
  videoEl.addEventListener('error', () => { if (videoEl.networkState === 3) frameCap.hidden = false; }, true);
  videoEl.addEventListener('pause', () => setTimeout(forcePlay, 80));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) forcePlay(); });
  [100, 300, 700, 1500, 3000].forEach(t => setTimeout(forcePlay, t));

  /* ================= TIỆN ÍCH TỆP ================= */
  const splitName = (filename) => {
    const i = filename.lastIndexOf('.');
    if (i <= 0) return [filename, ''];
    return [filename.slice(0, i), filename.slice(i + 1)];
  };

  const fmtSize = (b) => {
    if (b < 1024) return b + ' B';
    const units = ['KB', 'MB', 'GB', 'TB'];
    let i = -1;
    do { b /= 1024; i++; } while (b >= 1024 && i < units.length - 1);
    return b.toFixed(b < 10 ? 1 : 0) + ' ' + units[i];
  };

  const safeName = (s) => s.replace(/[\\/]/g, '_');

  const getFullName = (item) => {
    const base = (item.nameInput.value || '').trim() || 'tep';
    const ext  = (item.extInput.value  || '').trim().replace(/^\.+/, '');
    return safeName(ext ? `${base}.${ext}` : base);
  };

  function makeRow(item) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `
      <div class="thumb" aria-hidden="true">◈</div>
      <div class="main">
        <div class="fname">
          <input class="name" spellcheck="false" autocomplete="off" placeholder="tên tệp">
          <span class="sep">.</span>
          <input class="ext" spellcheck="false" autocomplete="off" placeholder="đuôi">
        </div>
        <div class="meta">
          <span class="size"></span>
          <span>·</span>
          <span class="orig"></span>
        </div>
      </div>
      <button class="ico dl" title="Tải tệp này" type="button" aria-label="Tải tệp">↓</button>
      <button class="ico rm" title="Xoá khỏi danh sách" type="button" aria-label="Xoá tệp">×</button>
    `;

    const nameInput = row.querySelector('.name');
    const extInput  = row.querySelector('.ext');

    nameInput.value = item.name;
    extInput.value  = item.ext;
    row.querySelector('.size').textContent = fmtSize(item.file.size);
    row.querySelector('.orig').textContent = item.file.name;

    item.nameInput = nameInput;
    item.extInput  = extInput;

    row.querySelector('.dl').addEventListener('click', () => download(item));
    row.querySelector('.rm').addEventListener('click', () => {
      const idx = items.indexOf(item);
      if (idx > -1) items.splice(idx, 1);
      row.remove();
      refresh();
    });

    [nameInput, extInput].forEach(el => {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') download(item);
      });
    });

    return row;
  }

  function addFiles(fileList) {
    [...fileList].forEach((file) => {
      const [name, ext] = splitName(file.name);
      const item = { file, name, ext };
      items.push(item);
      listEl.appendChild(makeRow(item));
    });
    refresh();
  }

  function refresh() {
    const n = items.length;
    const hasFiles = n > 0;
    listSection.hidden = !hasFiles;
    exportPanel.hidden = !hasFiles;
    emptyExport.hidden = hasFiles;
    countEl.textContent = `✦ ${n} tệp sẵn sàng`;
    statusBadge.textContent = `${n} tệp`;
  }

  function download(item) {
    const full = getFullName(item);
    const url = URL.createObjectURL(item.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = full;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function exportListTxt() {
    if (!items.length) return;
    const lines = [
      'DANH SÁCH TỆP ĐÃ NHẬP & ĐỔI TÊN',
      '—'.repeat(36),
      ...items.map((item, i) =>
        `${String(i + 1).padStart(2, '0')}. ${item.file.name}  →  ${getFullName(item)}  (${fmtSize(item.file.size)})`
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'danh-sach-tep.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ================= SỰ KIỆN ================= */
  inputEl.addEventListener('change', (e) => {
    if (e.target.files.length) addFiles(e.target.files);
    inputEl.value = '';
  });

  dropEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropEl.classList.add('drag');
  });
  dropEl.addEventListener('dragleave', () => dropEl.classList.remove('drag'));
  dropEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropEl.classList.remove('drag');
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });

  ['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));

  clearBtn.addEventListener('click', () => {
    items.length = 0;
    listEl.innerHTML = '';
    refresh();
  });

  exportTxtBtn.addEventListener('click', exportListTxt);

  dlAllBtn.addEventListener('click', () => {
    items.forEach((item, i) => setTimeout(() => download(item), i * 240));
  });

  refresh();
})();

