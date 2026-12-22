// Workspace tabs, responsive device mode and VoiceControlCommands helper.
(() => {
  const frame = document.getElementById('tagFrame');
  // Explicitly load the TAG document; an iframe without src renders as a blank panel.
  if (frame && !frame.getAttribute('src')) frame.src = 'pages/tag.html';
  const modeButton = document.getElementById('deviceModeToggle');
  const modes = ['auto', 'mobile', 'pc'];
  let mode = 'auto';

  function detectDevice() {
    const uaMobile = Boolean(navigator.userAgentData?.mobile) || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const narrow = window.matchMedia('(max-width: 760px)').matches;
    const touchNarrow = window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024;
    return (uaMobile || narrow || touchNarrow) ? 'mobile' : 'pc';
  }

  function applyDeviceMode() {
    const actual = mode === 'auto' ? detectDevice() : mode;
    document.documentElement.dataset.deviceMode = actual;
    document.documentElement.dataset.devicePreference = mode;
    if (modeButton) {
      const mobile = actual === 'mobile';
      modeButton.classList.toggle('is-mobile', mobile);
      modeButton.classList.toggle('is-pc', !mobile);
      modeButton.querySelector('.device-mode-icon').textContent = mobile ? '▯' : '▣';
      modeButton.querySelector('.device-mode-label').textContent = mode.toUpperCase();
      modeButton.title = mode === 'auto'
        ? `Tự nhận diện: ${mobile ? 'Mobile' : 'PC'}. Chạm để đổi chế độ.`
        : `Đang ép giao diện ${mobile ? 'Mobile' : 'PC'}. Chạm để chuyển chế độ tiếp theo.`;
      modeButton.setAttribute('aria-label', `Chế độ ${mode}; giao diện ${mobile ? 'Mobile' : 'PC'}. Chạm để chuyển.`);
    }
    if (frame?.contentWindow) {
      frame.contentWindow.postMessage({ type: 'PLIST_DEVICE_MODE', mode: actual, preference: mode }, '*');
    }
  }

  if (modeButton) {
    modeButton.addEventListener('click', () => {
      mode = modes[(modes.indexOf(mode) + 1) % modes.length];
      applyDeviceMode();
    });
  }
  window.addEventListener('resize', () => { if (mode === 'auto') applyDeviceMode(); }, { passive: true });
  if (frame) frame.addEventListener('load', applyDeviceMode);
  applyDeviceMode();

  window.switchWorkspaceTab = function(which) {
    const isPlist = which === 'plist';
    const panelPlist = document.getElementById('panelPlist');
    const panelTag = document.getElementById('panelTag');
    const tabPlist = document.getElementById('tabPlist');
    const tabTag = document.getElementById('tabTag');
    panelPlist.classList.toggle('active', isPlist);
    panelTag.classList.toggle('active', !isPlist);
    panelTag.hidden = isPlist;
    tabPlist.classList.toggle('active', isPlist);
    tabTag.classList.toggle('active', !isPlist);
    tabPlist.setAttribute('aria-selected', String(isPlist));
    tabTag.setAttribute('aria-selected', String(!isPlist));
    if (!isPlist && frame?.contentWindow) {
      try { frame.contentWindow.postMessage({ type: 'TAG_VIDEO_RESUME' }, '*'); } catch (_) {}
    }
  };
})();

function addVoiceControlCommands() {
  if (!window.plistData || plistData.type !== 'dict') {
    alert('Root hiện tại không phải Dictionary. Hãy mở một Plist dạng dict trước.');
    return;
  }
  const existing = plistData.children.find(n => n.key === 'VoiceControlCommands');
  if (existing) {
    existing._expanded = true;
    render();
    alert('VoiceControlCommands đã tồn tại. Đã mở mục để bạn chỉnh sửa hoặc nhập XML bên dưới.');
    return;
  }
  plistData.children.push({ key: 'VoiceControlCommands', type: 'dict', value: '', children: [], _expanded: true, _limit: 80, _selected: false, _showInlinePreview: false });
  render();
  alert('Đã thêm VoiceControlCommands dạng Dictionary. Bạn có thể nhập XML/Plist vào mục này và xuất lại. Lưu ý: key tùy chỉnh không tự kích hoạt Voice Control trên iOS nếu không thuộc schema Apple hỗ trợ.');
}
