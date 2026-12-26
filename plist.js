
    let plistData = { key: "Root", type: "dict", value: "", children: [], _expanded: true, _limit: 80, _selected: false, _showInlinePreview: false };
    let originalExtension = "mobileconfig"; 
    let originalFileName = "config"; 
    let activeNodeRef = null;
    let targetRowPathStr = ""; 
    let lastSelectedPath = ""; 
    let base64TargetType = ""; 
    let plainTextTargetType = "";

    let holdTimer = null;
    let holdInterval = null;

    // Ép video chạy liên tục mà không bị dừng đứng yên
    window.addEventListener('DOMContentLoaded', () => {
        const video = document.getElementById('bgVideo');
        if (video) {
            video.play().catch(err => {
                console.log("Auto-play video:", err);
            });
        }
    });

    /**
     * Hàm quét và gỡ chữ ký số PKCS#7 / CMS trên file mobileconfig/plist
     * Tương tự lệnh: security cms -D hoặc openssl smime -verify
     */
    function stripSignedProfileSignature(rawString) {
        if (!rawString) return "";
        let xmlStart = rawString.search(/<\?xml|<plist/i);
        let xmlEnd = rawString.search(/<\/plist>/i);

        if (xmlStart !== -1 && xmlEnd !== -1) {
            xmlEnd += "</plist>".length;
            return rawString.substring(xmlStart, xmlEnd);
        }
        return rawString;
    }

    function encodeHtmlEntities(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function getNodeTextContent(el) {
        if (!el) return "";
        return (el.textContent || "").trim();
    }

    function cloneNode(node) {
        return {
            key: node.key,
            type: node.type,
            value: node.value,
            _expanded: node._expanded,
            _limit: node._limit || 80,
            _selected: false,
            _showInlinePreview: false,
            children: node.children ? node.children.map(child => cloneNode(child)) : []
        };
    }

    function getNodeByPath(pathArray) {
        let current = plistData;
        for (let i = 0; i < pathArray.length; i++) {
            current = current.children[pathArray[i]];
        }
        return current;
    }

    function handleQuickTypeChange(type) {
        const valInput = document.getElementById('quickAddValue');
        const btnFile = document.getElementById('quickAddBtnFile');
        const btnText = document.getElementById('quickAddBtnText');

        if (type === 'dict' || type === 'array' || type === 'true' || type === 'false') {
            valInput.value = ""; valInput.disabled = true; valInput.placeholder = "(Nút nhánh con)";
            btnFile.style.display = "none"; btnText.style.display = "none";
        } else if (type === 'data') {
            valInput.value = ""; valInput.style.display = "none";
            btnFile.style.display = "inline-flex"; btnText.style.display = "none";
        } else {
            valInput.disabled = false; valInput.style.display = "inline-flex"; valInput.placeholder = "Value...";
            btnFile.style.display = "inline-flex"; btnText.style.display = "inline-flex";
        }
    }

    function executeQuickAdd() {
        let key = document.getElementById('quickAddKey').value.trim();
        let type = document.getElementById('quickAddType').value;
        let value = document.getElementById('quickAddValue').value;

        if (plistData.type === 'dict' && !key) {
            alert("Vui lòng nhập Tên Key!"); return;
        }

        let realType = (type === 'true' || type === 'false') ? 'boolean' : type;
        let realValue = (type === 'true' || type === 'false') ? type : value;

        if (realType === 'string' && realValue) {
            realValue = encodeHtmlEntities(realValue);
        }

        const newNode = {
            key: key || plistData.children.length.toString(),
            type: realType,
            value: (realType === 'dict' || realType === 'array') ? "" : realValue,
            children: [], _expanded: false, _limit: 80, _selected: false, _showInlinePreview: false
        };

        plistData.children.push(newNode);
        document.getElementById('quickAddKey').value = "";
        document.getElementById('quickAddValue').value = "";
        render();
    }

    function prepareXmlString(rawContent) {
        let cleanedContent = stripSignedProfileSignature(rawContent);
        let trimmed = cleanedContent.trim();
        if (!trimmed.includes('<plist')) {
            trimmed = `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${trimmed}</dict></plist>`;
        }
        return trimmed;
    }

    function handleUnsignOnlyFile(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            let originalText = evt.target.result;
            let unsignedXml = stripSignedProfileSignature(originalText);
            
            if (unsignedXml === originalText && !originalText.includes('<?xml')) {
                alert("File này chưa được ký số hoặc không chứa mã Plist/XML!");
                return;
            }

            const blob = new Blob([unsignedXml], { type: "text/xml;charset=utf-8" });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            
            let nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
            link.download = `${nameWithoutExt}_unsigned.mobileconfig`;
            link.click();
            
            alert("✔️ Đã gỡ chữ ký số thành công và xuất file!");
        };
        reader.readAsText(file);
    }

    function loadFile(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
        document.getElementById('fileStatus').innerText = `Đang xử lý: ${file.name} (${fileSizeMB} MB)...`;
        
        const lastDotIndex = file.name.lastIndexOf('.');
        if (lastDotIndex !== -1) {
            originalFileName = file.name.substring(0, lastDotIndex);
            originalExtension = file.name.substring(lastDotIndex + 1);
        }

        if (file.size > 100 * 1024 * 1024 && !confirm('Tệp lớn hơn 100 MB. Trình duyệt trên máy yếu có thể thiếu RAM hoặc bị treo khi phân tích XML. Bạn vẫn muốn thử mở?')) return;
        if (file.size > 25 * 1024 * 1024) {
            const proceed = confirm(`Tệp có kích thước ${fileSizeMB} MB. Để giảm lag, chỉ 80 dòng đầu mỗi nhánh được hiển thị; các phần còn lại tải khi bạn bấm nút. Tiếp tục?`);
            if (!proceed) return;
        }
        const reader = new FileReader();
        reader.onload = (evt) => {
            setTimeout(() => { 
                try {
                    let xmlStr = prepareXmlString(evt.target.result);
                    const xmlDoc = new DOMParser().parseFromString(xmlStr, "text/xml");
                    
                    const parserError = xmlDoc.querySelector("parsererror");
                    if (parserError) {
                        throw new Error(parserError.textContent);
                    }

                    let rootElement = xmlDoc.documentElement;
                    if (rootElement.tagName === "plist") rootElement = rootElement.firstElementChild;
                    
                    plistData = parsePlistNode(rootElement, "Root");
                    plistData._expanded = true; 
                    document.getElementById('fileStatus').innerText = `Đã nạp: ${file.name} (${fileSizeMB} MB)`;
                    
                    updateMetaInputsFromTree();
                    render();
                } catch (err) {
                    alert("Lỗi cấu trúc Plist XML: " + err.message);
                    document.getElementById('fileStatus').innerText = "Lỗi file!";
                }
            }, 30);
        };
        reader.readAsText(file);
    }

    function parsePlistNode(el, keyName) {
        if (!el) return { key: keyName, type: "string", value: "", children: [], _expanded: false, _limit: 80, _selected: false, _showInlinePreview: false };
        const type = el.tagName.toLowerCase();
        let node = { key: keyName, type: type, value: "", children: [], _expanded: false, _limit: 80, _selected: false, _showInlinePreview: false };

        if (type === "dict") {
            const childrenElements = Array.from(el.children);
            let currentKey = "";
            for (let i = 0; i < childrenElements.length; i++) {
                const child = childrenElements[i];
                if (child.tagName.toLowerCase() === "key") {
                    currentKey = child.textContent;
                } else {
                    node.children.push(parsePlistNode(child, currentKey || `Key_${i}`));
                    currentKey = "";
                }
            }
        } else if (type === "array") {
            Array.from(el.children).forEach((child, index) => {
                node.children.push(parsePlistNode(child, index.toString()));
            });
        } else if (type === "true" || type === "false") {
            node.type = "boolean"; node.value = type;
        } else {
            node.value = getNodeTextContent(el);
        }
        return node;
    }

    function updateMetaInputsFromTree() {
        if (plistData && plistData.type === 'dict') {
            ['PayloadDisplayName', 'PayloadIdentifier', 'PayloadOrganization', 'PayloadDescription', 'PayloadUUID', 'PayloadRemovalDisallowed'].forEach(field => {
                const targetNode = plistData.children.find(c => c.key === field);
                if (field === 'PayloadRemovalDisallowed') {
                    document.getElementById('metaRemoval').value = targetNode ? targetNode.value : "false";
                } else {
                    const inputId = 'meta' + field.replace('Payload', '');
                    document.getElementById(inputId).value = targetNode ? targetNode.value : "";
                }
            });
        }
    }

    function syncMetaToTree(keyName, value, dataType) {
        if (plistData && plistData.type === 'dict') {
            let targetNode = plistData.children.find(c => c.key === keyName);
            if (!targetNode) {
                targetNode = { key: keyName, type: dataType, value: value, children: [], _expanded: false, _limit: 80, _selected: false, _showInlinePreview: false };
                plistData.children.push(targetNode);
            } else {
                targetNode.type = dataType; targetNode.value = value;
            }
            render();
        }
    }

    function toggleExpand(pathStr) {
        const path = pathStr === "" ? [] : pathStr.split(',').map(Number);
        const node = path.length === 0 ? plistData : getNodeByPath(path);
        node._expanded = !node._expanded;
        render();
    }

    function toggleSelectNode(pathStr, checked) {
        const path = pathStr === "" ? [] : pathStr.split(',').map(Number);
        const node = path.length === 0 ? plistData : getNodeByPath(path);
        node._selected = checked;
        if (checked) lastSelectedPath = pathStr;
        render();
    }

    function toggleSelectAll(checked) {
        function setAll(node) {
            node._selected = checked;
            if (node.children) node.children.forEach(setAll);
        }
        plistData.children.forEach(setAll);
        render();
    }

    function duplicateSingleNode(pathStr) {
        const path = pathStr.split(',').map(Number);
        const parentPath = path.slice(0, -1);
        const index = path[path.length - 1];
        const parentNode = parentPath.length === 0 ? plistData : getNodeByPath(parentPath);

        const sourceNode = parentNode.children[index];
        const duplicatedNode = cloneNode(sourceNode);

        if (parentNode.type === 'dict') {
            duplicatedNode.key = sourceNode.key + "_copy";
        }

        parentNode.children.splice(index + 1, 0, duplicatedNode);

        if (parentNode.type === 'array') {
            parentNode.children.forEach((c, idx) => c.key = idx.toString());
        }

        updateMetaInputsFromTree();
        render();
    }

    function duplicateSelectedNodes() {
        let count = 0;
        function processChildren(parentNode) {
            if (!parentNode.children || parentNode.children.length === 0) return;

            for (let i = parentNode.children.length - 1; i >= 0; i--) {
                const child = parentNode.children[i];
                processChildren(child);

                if (child._selected) {
                    const duplicated = cloneNode(child);
                    if (parentNode.type === 'dict') {
                        duplicated.key = child.key + "_copy";
                    }
                    parentNode.children.splice(i + 1, 0, duplicated);
                    count++;
                }
            }

            if (parentNode.type === 'array') {
                parentNode.children.forEach((c, idx) => c.key = idx.toString());
            }
        }

        processChildren(plistData);

        if (count === 0) {
            alert("Vui lòng tích chọn ít nhất 1 mục để nhân bản!");
            return;
        }

        updateMetaInputsFromTree();
        render();
    }

    function openModal(modalId) { document.getElementById(modalId).style.display = 'flex'; }
    function closeModal(modalId) { document.getElementById(modalId).style.display = 'none'; }

    function openTextEditModal(pathStr) {
        const path = pathStr.split(',').map(Number);
        activeNodeRef = getNodeByPath(path);
        document.getElementById('modalTextarea').value = activeNodeRef.value;
        openModal('textModal');
    }

    function saveModalValue() {
        if (activeNodeRef) {
            activeNodeRef.value = document.getElementById('modalTextarea').value;
            updateMetaInputsFromTree();
            render(); 
        }
        closeModal('textModal');
    }

    function handleModalPlistFileSelect(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            document.getElementById('modalTextarea').value = stripSignedProfileSignature(evt.target.result);
        };
        reader.readAsText(file);
    }

    function triggerRowPlistFile(pathStr) {
        targetRowPathStr = pathStr;
        document.getElementById('rowPlistFileInput').value = "";
        document.getElementById('rowPlistFileInput').click();
    }

    function handleRowPlistFileSelect(e) {
        if (!e.target.files.length || !targetRowPathStr) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            updateValueDirect(targetRowPathStr, stripSignedProfileSignature(evt.target.result));
            render();
        };
        reader.readAsText(file);
    }

    function openInsertModal() {
        let targetKeyName = "Root";
        if (lastSelectedPath !== "") {
            let targetNode = getNodeByPath(lastSelectedPath.split(',').map(Number));
            targetKeyName = `<${targetNode.key}>`;
        }
        document.getElementById('insertXmlTitle').innerText = `Chèn XML ngay bên dưới vị trí: ${targetKeyName}`;
        document.getElementById('insertXmlCode').value = "";
        openModal('insertXmlModal');
    }

    function handleXmlInsertFileSelect(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            let rawCode = evt.target.result;
            processXmlAndInsert(rawCode);
        };
        reader.readAsText(file);
    }

    function executeXmlInsert() {
        let rawCode = document.getElementById('insertXmlCode').value.trim();
        if (!rawCode) return;
        processXmlAndInsert(rawCode);
        closeModal('insertXmlModal');
    }

    function processXmlAndInsert(rawCode) {
        let wrappedXml = prepareXmlString(rawCode);

        try {
            const parser = new DOMParser();
            let xmlDoc = parser.parseFromString(wrappedXml, "text/xml");

            const parserError = xmlDoc.querySelector("parsererror");
            if (parserError) {
                throw new Error(parserError.textContent);
            }

            let rootEl = xmlDoc.documentElement;
            if (rootEl.tagName === "plist") rootEl = rootEl.firstElementChild;

            const parsedNode = parsePlistNode(rootEl, "InsertedCode");

            if (lastSelectedPath === "") {
                if (parsedNode.type === 'dict' || parsedNode.type === 'array') {
                    parsedNode.children.forEach(c => plistData.children.push(c));
                } else {
                    plistData.children.push(parsedNode);
                }
            } else {
                const targetPath = lastSelectedPath.split(',').map(Number);
                const parentPath = targetPath.slice(0, -1);
                const targetIndex = targetPath[targetPath.length - 1];
                const parentNode = parentPath.length === 0 ? plistData : getNodeByPath(parentPath);

                let nodesToInsert = (parsedNode.type === 'dict' || parsedNode.type === 'array') ? parsedNode.children : [parsedNode];
                
                parentNode.children.splice(targetIndex + 1, 0, ...nodesToInsert);
                
                if (parentNode.type === 'array') {
                    parentNode.children.forEach((c, i) => c.key = i.toString());
                }
            }

            updateMetaInputsFromTree();
            render();
            alert("✔️ Đã phân rã và nạp thành công các mục chức năng!");
        } catch (err) {
            alert("Lỗi chèn XML: " + err.message);
        }
    }

    function toggleInlinePreview(pathStr) {
        const path = pathStr === "" ? [] : pathStr.split(',').map(Number);
        const node = path.length === 0 ? plistData : getNodeByPath(path);
        node._showInlinePreview = !node._showInlinePreview;
        render();
    }

    function toggleSelectedInlinePreview() {
        let found = false;
        function processNode(node) {
            if (node._selected) {
                node._showInlinePreview = !node._showInlinePreview;
                found = true;
            }
            if (node.children) node.children.forEach(processNode);
        }
        processNode(plistData);
        if (!found) alert("Vui lòng tích chọn ít nhất 1 mục để mở xem XML!");
        render();
    }

    function applyInlineXML(pathStr) {
        try {
            const textarea = document.getElementById(`inline_xml_${pathStr}`);
            if (!textarea) return;
            let editedXml = prepareXmlString(textarea.value);

            const parser = new DOMParser();
            let xmlDoc = parser.parseFromString(editedXml, "text/xml");

            const parserError = xmlDoc.querySelector("parsererror");
            if (parserError) {
                throw new Error(parserError.textContent);
            }

            let rootEl = xmlDoc.documentElement;
            if (rootEl.tagName === "plist") rootEl = rootEl.firstElementChild;

            const path = pathStr === "" ? [] : pathStr.split(',').map(Number);
            const oldNode = path.length === 0 ? plistData : getNodeByPath(path);
            
            const parsedNode = parsePlistNode(rootEl, oldNode.key);
            oldNode.type = parsedNode.type;
            oldNode.value = parsedNode.value;
            oldNode.children = parsedNode.children;

            updateMetaInputsFromTree();
            render();
            alert("✔️ Đã cập nhật XML!");
        } catch (err) {
            alert("Lỗi XML: " + err.message);
        }
    }

    function triggerBase64File(target) {
        if (target === 'direct' && lastSelectedPath === "") {
            alert("Vui lòng chọn 1 mục trên danh sách trước khi nạp Base64!"); return;
        }
        base64TargetType = target === 'direct' ? lastSelectedPath : target;
        document.getElementById('base64FileInput').value = "";
        document.getElementById('base64FileInput').click();
    }

    function handleBase64FileSelect(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            const base64String = evt.target.result.split(',')[1] || evt.target.result;
            if (base64TargetType === "modal") {
                document.getElementById('modalTextarea').value = base64String;
            } else if (base64TargetType === "quickAdd") {
                document.getElementById('quickAddValue').value = base64String;
            } else {
                updateValueDirect(base64TargetType, base64String);
                render();
            }
        };
        reader.readAsDataURL(file);
    }

    function triggerPlainTextFile(target) {
        if (target === 'direct' && lastSelectedPath === "") {
            alert("Vui lòng chọn 1 mục trên danh sách trước khi nạp Text!"); return;
        }
        plainTextTargetType = target === 'direct' ? lastSelectedPath : target;
        document.getElementById('plainTextInput').value = "";
        document.getElementById('plainTextInput').click();
    }

    function handlePlainTextFileSelect(e) {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (evt) => {
            let pureText = evt.target.result;
            let encodedText = encodeHtmlEntities(pureText);

            if (plainTextTargetType === "modal") {
                document.getElementById('modalTextarea').value = encodedText;
            } else if (plainTextTargetType === "quickAdd") {
                document.getElementById('quickAddValue').value = encodedText;
            } else {
                updateValueDirect(plainTextTargetType, encodedText);
                render();
            }
        };
        reader.readAsText(file);
    }

    function updateValueDirect(pathStr, val) {
        const path = pathStr.split(',').map(Number);
        const node = getNodeByPath(path);
        node.value = val; 
    }

    function updateKeyDirect(pathStr, val) {
        const path = pathStr.split(',').map(Number);
        const node = getNodeByPath(path);
        node.key = val; 
    }

    function actionAdd(pathStr) {
        const path = pathStr.split(',').map(Number);
        const parentNode = getNodeByPath(path);
        const newKey = parentNode.type === 'dict' ? "NewKey" : parentNode.children.length.toString();
        parentNode.children.push({ key: newKey, type: "string", value: "", children: [], _expanded: false, _limit: 80, _selected: false, _showInlinePreview: false });
        parentNode._expanded = true; 
        render();
    }

    function moveGroup(parentPathStr, dir) {
        const path = parentPathStr === "" ? [] : parentPathStr.split(',').map(Number);
        const parentNode = parentPathStr === "" ? plistData : getNodeByPath(path);
        const list = parentNode.children;
        if (!list || list.length === 0) return;

        if (dir === -1) {
            for (let i = 1; i < list.length; i++) {
                if (list[i]._selected && !list[i - 1]._selected) {
                    let temp = list[i]; list[i] = list[i - 1]; list[i - 1] = temp;
                }
            }
        } else if (dir === 1) {
            for (let i = list.length - 2; i >= 0; i--) {
                if (list[i]._selected && !list[i + 1]._selected) {
                    let temp = list[i]; list[i] = list[i + 1]; list[i + 1] = temp;
                }
            }
        }
        if (parentNode.type === 'array') list.forEach((c, idx) => c.key = idx.toString());
        render();
    }

    function startHoldMove(parentPathStr, index, dir) {
        const execute = () => moveGroup(parentPathStr, dir);
        execute();
        holdTimer = setTimeout(() => { holdInterval = setInterval(execute, 70); }, 250);
    }

    function stopHoldMove() {
        if (holdTimer) clearTimeout(holdTimer);
        if (holdInterval) clearInterval(holdInterval);
    }

    function actionDelete(parentPathStr, index) {
        const path = parentPathStr === "" ? [] : parentPathStr.split(',').map(Number);
        const parentNode = parentPathStr === "" ? plistData : getNodeByPath(path);
        parentNode.children.splice(index, 1);
        if (parentNode.type === 'array') parentNode.children.forEach((c, idx) => c.key = idx.toString());
        updateMetaInputsFromTree();
        render();
    }

    function loadMore(pathStr) {
        const path = pathStr === "" ? [] : pathStr.split(',').map(Number);
        const node = path.length === 0 ? plistData : getNodeByPath(path);
        node._limit += 100;
        render();
    }

    function render() {
        const countNode = document.getElementById("plistCount");
        if (countNode) countNode.textContent = `Mobileconfig · ${(plistData && plistData.children ? plistData.children.length : 0)} phần tử`;
        const body = document.getElementById('treeBody');
        body.innerHTML = '';
        renderRow(plistData, body, 0, []);
    }

    function renderRow(node, container, depth, path) {
        const tr = document.createElement('tr');
        const isRoot = path.length === 0;
        const hasChildren = (node.type === 'dict' || node.type === 'array') && node.children && node.children.length > 0;
        const currentPathStr = path.join(',');

        if (node._selected) tr.className = "row-selected";

        const tdSelect = document.createElement('td');
        tdSelect.style.textAlign = 'center';
        if (!isRoot) {
            const chk = document.createElement('input');
            chk.type = 'checkbox';
            chk.checked = !!node._selected;
            chk.onchange = (e) => toggleSelectNode(currentPathStr, e.target.checked);
            tdSelect.appendChild(chk);
        }
        tr.appendChild(tdSelect);

        const tdKey = document.createElement('td');
        tdKey.style.paddingLeft = (depth * 14 + 6) + "px";
        const keyContainer = document.createElement('div');
        keyContainer.className = 'key-container';
        
        if (hasChildren) {
            const toggleBtn = document.createElement('button');
            toggleBtn.className = 'toggle-btn';
            toggleBtn.innerText = node._expanded ? '▼' : '▶';
            toggleBtn.onclick = () => toggleExpand(currentPathStr);
            keyContainer.appendChild(toggleBtn);
        } else {
            const spacer = document.createElement('span'); spacer.style.width = '16px'; keyContainer.appendChild(spacer);
        }

        if (!isRoot) {
            const parentPath = path.slice(0, -1);
            const parentNode = parentPath.length === 0 ? plistData : getNodeByPath(parentPath);
            if (parentNode.type === 'dict') {
                const input = document.createElement('input');
                input.className = 'input-text';
                input.value = node.key;
                input.onchange = (e) => updateKeyDirect(currentPathStr, e.target.value);
                keyContainer.appendChild(input);
            } else {
                const label = document.createElement('span'); label.innerText = `Item ${path[path.length - 1]}`; label.style.color = "#222";
                keyContainer.appendChild(label);
            }
        } else {
            keyContainer.innerHTML = `<strong>Root (${node.type})</strong>`;
        }
        tdKey.appendChild(keyContainer);
        tr.appendChild(tdKey);

        const tdType = document.createElement('td');
        const select = document.createElement('select');
        ['dict', 'array', 'string', 'integer', 'real', 'boolean', 'data', 'date'].forEach(t => {
            const opt = document.createElement('option'); opt.value = t; opt.innerText = t;
            if(node.type === t) opt.selected = true;
            select.appendChild(opt);
        });
        select.onchange = (e) => {
            node.type = e.target.value;
            node.children = (node.type === 'dict' || node.type === 'array') ? node.children || [] : [];
            render();
        };
        tdType.appendChild(select);
        tr.appendChild(tdType);

        const tdVal = document.createElement('td');
        if (node.type !== 'dict' && node.type !== 'array') {
            if (node.type === 'boolean') {
                const selectBool = document.createElement('select');
                ['true', 'false'].forEach(b => {
                    const opt = document.createElement('option'); opt.value = b; opt.innerText = b;
                    if(node.value === b) opt.selected = true;
                    selectBool.appendChild(opt);
                });
                selectBool.onchange = (e) => updateValueDirect(currentPathStr, e.target.value);
                tdVal.appendChild(selectBool);
            } else {
                const valWrapper = document.createElement('div');
                valWrapper.className = 'value-wrapper';

                const txtPreview = document.createElement('div');
                txtPreview.className = 'text-preview-trunc';
                txtPreview.innerText = (node.value || "").substring(0, 48) + ((node.value && node.value.length > 48) ? "…  [Bấm để xem toàn bộ]" : "");
                txtPreview.title = 'Bấm để xem và chỉnh sửa toàn bộ nội dung';
                txtPreview.setAttribute('role','button');
                txtPreview.tabIndex = 0;
                txtPreview.onclick = () => openTextEditModal(currentPathStr);
                txtPreview.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTextEditModal(currentPathStr); } };
                valWrapper.appendChild(txtPreview);

                const btnPlist = document.createElement('button');
                btnPlist.className = 'btn'; btnPlist.style.background = 'rgba(0, 122, 255, 0.15)'; btnPlist.style.color = '#007aff'; btnPlist.style.borderColor = 'rgba(0, 122, 255, 0.3)';
                btnPlist.innerText = '📂 Plist/XML/TXT';
                btnPlist.onclick = () => triggerRowPlistFile(currentPathStr);
                valWrapper.appendChild(btnPlist);

                const btnFile = document.createElement('button');
                btnFile.className = 'btn'; btnFile.innerText = '📎 File';
                btnFile.onclick = () => triggerBase64File(currentPathStr);
                valWrapper.appendChild(btnFile);

                const btnText = document.createElement('button');
                btnText.className = 'btn'; btnText.style.color = '#d35400'; btnText.innerText = '📝 Text';
                btnText.onclick = () => triggerPlainTextFile(currentPathStr);
                valWrapper.appendChild(btnText);

                const btnEditLarge = document.createElement('button');
                btnEditLarge.className = 'btn'; btnEditLarge.style.color = '#007aff'; btnEditLarge.innerText = '📝 Sửa';
                btnEditLarge.onclick = () => openTextEditModal(currentPathStr);
                valWrapper.appendChild(btnEditLarge);

                tdVal.appendChild(valWrapper);
            }
        } else {
            tdVal.style.color = '#333'; tdVal.style.fontSize = '11px';
            tdVal.innerText = `(${node.children.length} phần tử)`;
        }
        tr.appendChild(tdVal);

        const tdAct = document.createElement('td');
        if (node.type === 'dict' || node.type === 'array') {
            const btnAddChild = document.createElement('button');
            btnAddChild.className = 'btn'; btnAddChild.innerText = '+ CodeData';
            btnAddChild.onclick = () => actionAdd(currentPathStr);
            tdAct.appendChild(btnAddChild);
        }

        const btnToggleInline = document.createElement('button');
        btnToggleInline.className = 'btn'; btnToggleInline.style.color = '#27ae60'; btnToggleInline.innerText = '👁️ XML';
        btnToggleInline.onclick = () => toggleInlinePreview(currentPathStr);
        tdAct.appendChild(btnToggleInline);

        if (!isRoot) {
            const index = path[path.length - 1];
            const parentPathStr = path.slice(0, -1).join(',');

            const btnDup = document.createElement('button'); btnDup.className = 'btn btn-warning'; btnDup.innerText = '📄 Duplicate';
            btnDup.onclick = () => duplicateSingleNode(currentPathStr);
            tdAct.appendChild(btnDup);

            const btnUp = document.createElement('button'); btnUp.className = 'btn'; btnUp.innerText = '▲';
            btnUp.onmousedown = () => startHoldMove(parentPathStr, index, -1);
            btnUp.onmouseup = stopHoldMove; btnUp.onmouseleave = stopHoldMove;

            const btnDown = document.createElement('button'); btnDown.className = 'btn'; btnDown.innerText = '▼';
            btnDown.onmousedown = () => startHoldMove(parentPathStr, index, 1);
            btnDown.onmouseup = stopHoldMove; btnDown.onmouseleave = stopHoldMove;

            const btnDel = document.createElement('button'); btnDel.className = 'btn btn-danger'; btnDel.innerText = '✕';
            btnDel.onclick = () => actionDelete(parentPathStr, index);

            tdAct.appendChild(btnUp); tdAct.appendChild(btnDown); tdAct.appendChild(btnDel);
        }
        tr.appendChild(tdAct);
        container.appendChild(tr);

        if (node._showInlinePreview) {
            const trInline = document.createElement('tr');
            trInline.className = 'inline-preview-row';
            const tdInline = document.createElement('td');
            tdInline.colSpan = 5;

            let nodeXml = (node.key && !isRoot) ? `<key>${node.key}</key>\n` : "";
            nodeXml += buildXMLString(node, "");

            tdInline.innerHTML = `
                <div class="inline-preview-box">
                    <div class="inline-preview-header">
                        <span>📌 XML hiển thị dưới mục <${node.key}> [Kiểu: ${node.type}]</span>
                        <div>
                            <button class="btn btn-success" onclick="applyInlineXML('${currentPathStr}')">✔️ Cập nhật thay đổi XML</button>
                            <button class="btn btn-danger" onclick="toggleInlinePreview('${currentPathStr}')">✕ Đóng</button>
                        </div>
                    </div>
                    <textarea class="inline-textarea" id="inline_xml_${currentPathStr}" spellcheck="false"></textarea>
                </div>
            `;
            trInline.appendChild(tdInline);
            container.appendChild(trInline);
            
            document.getElementById(`inline_xml_${currentPathStr}`).value = nodeXml;
        }

        if ((node.type === 'dict' || node.type === 'array') && node.children && node._expanded) {
            const limit = node._limit || 80;
            const childrenToRender = node.children.slice(0, limit);
            childrenToRender.forEach((c, i) => renderRow(c, container, depth + 1, [...path, i]));

            if (node.children.length > limit) {
                const trLoadMore = document.createElement('tr');
                const tdLoadMore = document.createElement('td');
                tdLoadMore.colSpan = 5;
                tdLoadMore.innerHTML = `<button class="btn-loadmore" onclick="loadMore('${currentPathStr}')">📥 Còn ${node.children.length - limit} phần tử. Nhấn để tải thêm...</button>`;
                trLoadMore.appendChild(tdLoadMore);
                container.appendChild(trLoadMore);
            }
        }
    }

    function buildXMLString(node, indent = "    ") {
        let xml = "";
        if (node.type === "dict") {
            xml += `${indent}<dict>\n`;
            if (node.children && node.children.length > 0) {
                node.children.forEach(child => {
                    xml += `${indent}    <key>${child.key}</key>\n`;
                    xml += buildXMLString(child, indent + "    ");
                });
            }
            xml += `${indent}</dict>\n`;
        } else if (node.type === "array") {
            xml += `${indent}<array>\n`;
            if (node.children && node.children.length > 0) {
                node.children.forEach(child => xml += buildXMLString(child, indent + "    "));
            }
            xml += `${indent}</array>\n`;
        } else if (node.type === "boolean") {
            xml += `${indent}<${node.value}/>\n`;
        } else if (node.type === "data") {
            let cleanData = (node.value || "").trim();
            xml += `${indent}<data>${cleanData}</data>\n`;
        } else {
            let rawVal = node.value || "";
            let encodedVal = (rawVal.includes('&lt;') || rawVal.includes('&gt;')) ? rawVal : encodeHtmlEntities(rawVal);
            xml += `${indent}<${node.type}>${encodedVal}</${node.type}>\n`;
        }
        return xml;
    }

    function exportFile() {
        let xmlContent = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${buildXMLString(plistData)}</plist>`;
        const blob = new Blob([xmlContent], { type: "text/xml;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${originalFileName}.${originalExtension}`;
        link.click();
    }

    function exportSelectedOnly() {
        let selectedNodes = [];

        function collectSelected(node) {
            if (node._selected) {
                selectedNodes.push(node);
            } else if (node.children && node.children.length > 0) {
                node.children.forEach(collectSelected);
            }
        }

        collectSelected(plistData);

        if (selectedNodes.length === 0) {
            alert("Vui lòng tích chọn ít nhất 1 mục để xuất!");
            return;
        }

        let rawXmlContent = "";
        selectedNodes.forEach(node => {
            if (node.key && node.key !== "Root") {
                rawXmlContent += `<key>${node.key}</key>\n`;
            }
            rawXmlContent += buildXMLString(node, "");
        });

        const blob = new Blob([rawXmlContent.trim()], { type: "text/plain;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${originalFileName}_snippet.plist`;
        link.click();
    }

    handleQuickTypeChange('string');
    render();

/* Preset mobile: thêm khoá VoiceControlCommands dạng array vào plist root */
function addVoiceControlCommands() {
    if (!plistData || plistData.type !== 'dict') {
        alert('Hãy chọn hoặc tạo Root dạng dict trước khi thêm VoiceControlCommands.');
        return;
    }
    const exists = plistData.children.some(node => node.key === 'VoiceControlCommands');
    if (exists) {
        alert('VoiceControlCommands đã tồn tại trong cấu hình.');
        return;
    }
    plistData.children.push({
        key: 'VoiceControlCommands', type: 'array', value: '', children: [],
        _expanded: true, _limit: 80, _selected: false, _showInlinePreview: false
    });
    render();
}
