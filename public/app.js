(function () {
  'use strict';

  const CHUNK_SIZE = 64 * 1024; // 64KB на парче

  const params = new URLSearchParams(location.search);
  let session = params.get('s');

  // ---------- DOM ----------
  const topbar = document.getElementById('topbar');
  const statusEl = document.getElementById('status');
  const statusText = statusEl.querySelector('.status-text');
  const screenWaiting = document.getElementById('screen-waiting');
  const screenChat = document.getElementById('screen-chat');
  const qrHolder = document.getElementById('qr-holder');
  const urlText = document.getElementById('url-text');
  const copyBtn = document.getElementById('copy-url');
  const messagesEl = document.getElementById('messages');
  const composer = document.getElementById('composer');
  const textInput = document.getElementById('text-input');

  const fileInput = document.getElementById('file-input');
  const photoInput = document.getElementById('photo-input');
  const videoInput = document.getElementById('video-input');

  const attachWrap = document.querySelector('.attach-wrap');
  const btnPlus = document.getElementById('btn-plus');
  const attachMenu = document.getElementById('attach-menu');
  const menuPhoto = document.getElementById('menu-photo');
  const menuVideo = document.getElementById('menu-video');
  const menuFile = document.getElementById('menu-file');

  const btnMic = document.getElementById('btn-mic');
  const btnSend = document.getElementById('btn-send');

  let socket = null;
  let peerConnected = false;
  const incomingFiles = Object.create(null);

  // ---------- инициализация ----------
  async function init() {
    if (!session) {
      screenWaiting.classList.remove('screen--hidden');
      try {
        const res = await fetch('/api/info');
        const data = await res.json();
        session = data.session;
        renderQr(data);
      } catch (err) {
        qrHolder.innerHTML = '<div class="qr-loading">error — reload page</div>';
      }
    } else {
      showChat();
    }
    connectSocket();
  }

  function renderQr(data) {
    qrHolder.innerHTML = '<img src="' + data.qr + '" alt="QR код за връзка" class="qr-img">';
    urlText.textContent = data.url;
    copyBtn.onclick = function () {
      navigator.clipboard.writeText(data.url).then(function () {
        copyBtn.textContent = 'copied';
        setTimeout(function () { copyBtn.textContent = 'copy'; }, 1500);
      });
    };
  }

  function showChat() {
    screenWaiting.classList.add('screen--hidden');
    screenChat.classList.remove('screen--hidden');
    topbar.classList.add('topbar--hidden');
    textInput.focus({ preventScroll: true });
  }

  // ---------- socket.io ----------
  function connectSocket() {
    socket = io();

    socket.on('connect', function () {
      socket.emit('join', { session: session });
    });

    socket.on('presence', function (data) {
      const wasConnected = peerConnected;
      peerConnected = data.count >= 2;
      updateStatus();
      if (peerConnected && !wasConnected) {
        showChat();
        systemNote('peer connected');
      } else if (!peerConnected && wasConnected) {
        systemNote('peer disconnected');
      }
    });

    socket.on('join-error', function (msg) {
      alert(msg);
    });

    socket.on('message', function (payload) {
      addTextMessage(payload.text, 'in');
    });

    socket.on('file-meta', handleIncomingFileMeta);
    socket.on('file-chunk', handleIncomingFileChunk);
    socket.on('file-end', handleIncomingFileEnd);
  }

  function updateStatus() {
    statusEl.className = 'status ' + (peerConnected ? 'status--online' : 'status--waiting');
    statusText.textContent = peerConnected ? 'online' : 'waiting';
  }

  // ---------- помощни ----------
  function nowLabel() {
    return new Date().toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function scrollDown() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function systemNote(text) {
    const div = document.createElement('div');
    div.className = 'line--sys';
    div.textContent = text;
    messagesEl.appendChild(div);
    scrollDown();
  }

  function kindFromMime(mime) {
    if (!mime) return 'file';
    if (mime.indexOf('image/') === 0) return 'image';
    if (mime.indexOf('video/') === 0) return 'video';
    if (mime.indexOf('audio/') === 0) return 'audio';
    return 'file';
  }

  function whoMeta(dir) {
    return dir === 'out'
      ? { label: 'you', cls: 'who--you' }
      : { label: 'peer', cls: 'who--peer' };
  }

  // ---------- текстови съобщения (IRC-стил ред) ----------
  function addTextMessage(text, dir) {
    const who = whoMeta(dir);
    const div = document.createElement('div');
    div.className = 'line line--' + dir;
    div.innerHTML =
      '<span class="who ' + who.cls + '">&lt;' + who.label + '&gt;</span>' +
      '<span class="ts">' + nowLabel() + '</span>' +
      '<span class="txt">' + escapeHtml(text) + '</span>';
    messagesEl.appendChild(div);
    scrollDown();
  }

  composer.addEventListener('submit', function (e) {
    e.preventDefault();
    const text = textInput.value.trim();
    if (!text || !socket) return;
    socket.emit('message', { type: 'text', text: text });
    addTextMessage(text, 'out');
    textInput.value = '';
    textInput.dispatchEvent(new Event('input'));
  });

  // ---------- изпращане на файлове (снимки/видео/аудио/всичко) ----------
  function sendFile(file, kind) {
    if (!socket || !peerConnected) {
      alert('Няма свързано устройство все още.');
      return;
    }
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const meta = { id: id, name: file.name, size: file.size, mime: file.type, kind: kind };
    socket.emit('file-meta', meta);

    const bubble = addFileBubble(id, meta, 'out');

    const reader = new FileReader();
    reader.onload = function () {
      const buffer = reader.result;
      let offset = 0;

      function sendChunk() {
        if (offset >= buffer.byteLength) {
          socket.emit('file-end', { id: id });
          renderFileContent(bubble, meta, new Blob([buffer], { type: meta.mime || 'application/octet-stream' }));
          return;
        }
        const end = Math.min(offset + CHUNK_SIZE, buffer.byteLength);
        socket.emit('file-chunk', { id: id, chunk: buffer.slice(offset, end) });
        offset = end;
        setProgress(bubble, offset / meta.size);
        setTimeout(sendChunk, 0);
      }
      sendChunk();
    };
    reader.onerror = function () {
      alert('Грешка при четене на файла.');
    };
    reader.readAsArrayBuffer(file);
  }

  function addFileBubble(id, meta, dir) {
    const who = whoMeta(dir);
    const div = document.createElement('div');
    div.className = 'line line--' + dir + ' line--file';
    div.dataset.fileId = id;
    div.innerHTML =
      '<span class="who ' + who.cls + '">&lt;' + who.label + '&gt;</span>' +
      '<span class="ts">' + nowLabel() + '</span>' +
      '<span class="txt file-name">' + escapeHtml(meta.name) + '</span>' +
      '<div class="term-progress"><div class="term-progress-bar"></div></div>';
    messagesEl.appendChild(div);
    scrollDown();
    return div;
  }

  function setProgress(bubbleEl, ratio) {
    const bar = bubbleEl.querySelector('.term-progress-bar');
    if (bar) bar.style.width = Math.min(100, Math.round(ratio * 100)) + '%';
  }

  function renderFileContent(bubbleEl, meta, blob) {
    const progress = bubbleEl.querySelector('.term-progress');
    if (progress) progress.remove();

    const url = URL.createObjectURL(blob);

    if (meta.kind === 'image' || meta.kind === 'video' || meta.kind === 'audio') {
      const wrap = document.createElement('div');
      wrap.className = 'media-wrap';
      let mediaHtml;
      if (meta.kind === 'image') {
        mediaHtml = '<img src="' + url + '" class="media-img" alt="' + escapeHtml(meta.name) + '">';
      } else if (meta.kind === 'video') {
        mediaHtml = '<video src="' + url + '" class="media-video" controls playsinline></video>';
      } else {
        mediaHtml = '<audio src="' + url + '" controls></audio>';
      }
      wrap.innerHTML =
        mediaHtml +
        '<div class="media-actions"><a href="' + url + '" download="' + escapeHtml(meta.name) + '" class="save-btn">↓ запази</a></div>';
      bubbleEl.appendChild(wrap);
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = meta.name;
      link.className = 'file-chip';
      link.innerHTML = '↓ ' + escapeHtml(meta.name) + ' <span class="file-size">(' + formatSize(meta.size) + ')</span>';
      bubbleEl.appendChild(link);
    }
    scrollDown();
  }

  // ---------- получаване на файлове ----------
  function handleIncomingFileMeta(meta) {
    incomingFiles[meta.id] = { meta: meta, chunks: [], received: 0 };
    incomingFiles[meta.id].bubble = addFileBubble(meta.id, meta, 'in');
  }

  function handleIncomingFileChunk(payload) {
    const entry = incomingFiles[payload.id];
    if (!entry) return;
    const chunk = payload.chunk instanceof ArrayBuffer ? payload.chunk : payload.chunk.buffer || payload.chunk;
    entry.chunks.push(chunk);
    entry.received += chunk.byteLength || chunk.length || 0;
    if (entry.meta.size) setProgress(entry.bubble, entry.received / entry.meta.size);
  }

  function handleIncomingFileEnd(payload) {
    const entry = incomingFiles[payload.id];
    if (!entry) return;
    const blob = new Blob(entry.chunks, { type: entry.meta.mime || 'application/octet-stream' });
    renderFileContent(entry.bubble, entry.meta, blob);
    delete incomingFiles[payload.id];
  }

  // ---------- меню за прикачване ----------
  function openMenu() {
    attachMenu.classList.remove('attach-menu--hidden');
    btnPlus.classList.add('is-open');
    btnPlus.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    attachMenu.classList.add('attach-menu--hidden');
    btnPlus.classList.remove('is-open');
    btnPlus.setAttribute('aria-expanded', 'false');
  }
  btnPlus.onclick = function (e) {
    e.stopPropagation();
    if (attachMenu.classList.contains('attach-menu--hidden')) openMenu(); else closeMenu();
  };
  document.addEventListener('click', function (e) {
    if (!attachWrap.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  menuPhoto.onclick = function () { closeMenu(); photoInput.click(); };
  photoInput.onchange = function () {
    const file = photoInput.files[0];
    if (file) sendFile(file, 'image');
    photoInput.value = '';
  };

  menuVideo.onclick = function () { closeMenu(); videoInput.click(); };
  videoInput.onchange = function () {
    const file = videoInput.files[0];
    if (file) sendFile(file, 'video');
    videoInput.value = '';
  };

  menuFile.onclick = function () { closeMenu(); fileInput.click(); };
  fileInput.onchange = function () {
    const file = fileInput.files[0];
    if (file) sendFile(file, kindFromMime(file.type));
    fileInput.value = '';
  };

  // ---------- превключване микрофон / изпращане според текста ----------
  textInput.addEventListener('input', function () {
    const hasText = textInput.value.trim().length > 0;
    btnSend.classList.toggle('icon-btn--hidden', !hasText);
    btnMic.classList.toggle('icon-btn--hidden', hasText);
  });

  // ---------- гласово съобщение (изисква сигурен контекст: https или localhost) ----------
  let mediaRecorder = null;
  let recordedChunks = [];
  let isRecording = false;

  if (!(navigator.mediaDevices && window.MediaRecorder)) {
    btnMic.disabled = true;
    btnMic.title = 'Живото записване изисква защитена (https) връзка. Прикачи готов запис през менюто.';
    btnMic.style.opacity = '0.4';
  }

  btnMic.onclick = async function () {
    if (!peerConnected) {
      alert('Няма свързано устройство все още.');
      return;
    }
    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recordedChunks = [];
        const mimeType = (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm'))
          ? 'audio/webm' : '';
        mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType: mimeType }) : new MediaRecorder(stream);
        mediaRecorder.ondataavailable = function (e) {
          if (e.data && e.data.size > 0) recordedChunks.push(e.data);
        };
        mediaRecorder.onstop = function () {
          const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          const ext = (mediaRecorder.mimeType || '').indexOf('ogg') > -1 ? 'ogg' : 'webm';
          const file = new File([blob], 'глас-' + Date.now() + '.' + ext, { type: blob.type });
          sendFile(file, 'audio');
          stream.getTracks().forEach(function (t) { t.stop(); });
        };
        mediaRecorder.start();
        isRecording = true;
        btnMic.classList.add('icon-btn--recording');
      } catch (err) {
        alert('Няма достъп до микрофона: ' + err.message);
      }
    } else {
      mediaRecorder.stop();
      isRecording = false;
      btnMic.classList.remove('icon-btn--recording');
    }
  };

  init();
})();
