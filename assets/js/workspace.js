// Workspace tab controller and PLIST helper actions.
(() => {
  const frame = document.getElementById('tagFrame');
  if (frame) frame.src = 'pages/tag.html';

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
    if (!isPlist && frame && frame.contentWindow) {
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
    alert('VoiceControlCommands đã có trong Plist. Bạn có thể mở rộng và chỉnh sửa mục này.');
    return;
  }
  plistData.children.push({ key: 'VoiceControlCommands', type: 'dict', value: '', children: [], _expanded: true, _limit: 80, _selected: false, _showInlinePreview: false });
  render();
  alert('Đã thêm VoiceControlCommands dạng Dictionary rỗng vào cây Plist. Có thể chỉnh sửa và xuất XML/Mobileconfig. Lưu ý: đây là dữ liệu tùy chỉnh; iOS không kích hoạt Voice Control nếu key/payload không thuộc schema Apple hỗ trợ.');
}
