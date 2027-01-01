import { FFmpeg } from './node_modules/@ffmpeg/ffmpeg/dist/esm/index.js';
import { fetchFile } from './node_modules/@ffmpeg/util/dist/esm/index.js';

const $ = (id) => document.getElementById(id);

const els = {
  fileInput: $('fileInput'),
  mergeAddInput: $('mergeAddInput'),
  openBtnLabel: $('openBtnLabel'),
  addClipTopBtn: $('addClipTopBtn'),
  closeVideoBtn: $('closeVideoBtn'),
  topExportBtn: $('topExportBtn'),
  exportBtn: $('exportBtn'),
  trimAnotherBtn: $('trimAnotherBtn'),
  modeTrimTab: $('modeTrimTab'),
  modeMergeTab: $('modeMergeTab'),
  mergeCountBadge: $('mergeCountBadge'),
  trimSection: $('trimSection'),
  mergeSection: $('mergeSection'),
  mergeClipList: $('mergeClipList'),
  mergeTotalDuration: $('mergeTotalDuration'),
  trimMethodGroup: $('trimMethodGroup'),
  mergeMethodGroup: $('mergeMethodGroup'),
  mergeMethod: $('mergeMethod'),
  mergeMethodHint: $('mergeMethodHint'),
  engineDot: $('engineDot'),
  engineText: $('engineText'),
  fileMetaBar: $('fileMetaBar'),
  metaFileName: $('metaFileName'),
  metaResolution: $('metaResolution'),
  metaDuration: $('metaDuration'),
  metaSize: $('metaSize'),
  viewport: $('viewport'),
  dropzone: $('dropzone'),
  video: $('videoPlayer'),
  stageOverlay: $('stageOverlay'),
  overlayTitle: $('overlayTitle'),
  overlaySub: $('overlaySub'),
  jumpInBtn: $('jumpInBtn'),
  stepBackBtn: $('stepBackBtn'),
  playPauseBtn: $('playPauseBtn'),
  playIcon: $('playIcon'),
  pauseIcon: $('pauseIcon'),
  stepFwdBtn: $('stepFwdBtn'),
  jumpOutBtn: $('jumpOutBtn'),
  currentTimeDisplay: $('currentTimeDisplay'),
  totalTimeDisplay: $('totalTimeDisplay'),
  loopTrimBtn: $('loopTrimBtn'),
  playbackSpeedSelect: $('playbackSpeedSelect'),
  mutePreviewBtn: $('mutePreviewBtn'),
  volOnIcon: $('volOnIcon'),
  volOffIcon: $('volOffIcon'),
  resetTrimBtn: $('resetTrimBtn'),
  trimStartInput: $('trimStartInput'),
  trimEndInput: $('trimEndInput'),
  setInBtn: $('setInBtn'),
  setOutBtn: $('setOutBtn'),
  trimDurationDisplay: $('trimDurationDisplay'),
  exportFormat: $('exportFormat'),
  trimMethod: $('trimMethod'),
  trimMethodHint: $('trimMethodHint'),
  videoOptionsRow: $('videoOptionsRow'),
  exportQuality: $('exportQuality'),
  exportResolution: $('exportResolution'),
  audioOptionGroup: $('audioOptionGroup'),
  exportAudio: $('exportAudio'),
  exportProgressCard: $('exportProgressCard'),
  exportStatusText: $('exportStatusText'),
  exportPercentText: $('exportPercentText'),
  exportProgressFill: $('exportProgressFill'),
  downloadCard: $('downloadCard'),
  exportedFileName: $('exportedFileName'),
  exportedFileSize: $('exportedFileSize'),
  downloadLink: $('downloadLink'),
  timelineRuler: $('timelineRuler'),
  timelineTrack: $('timelineTrack'),
  filmstrip: $('filmstrip'),
  dimLeft: $('dimLeft'),
  dimRight: $('dimRight'),
  trimSelection: $('trimSelection'),
  handleLeft: $('handleLeft'),
  handleRight: $('handleRight'),
  trimBody: $('trimBody'),
  tooltipLeft: $('tooltipLeft'),
  tooltipRight: $('tooltipRight'),
  playhead: $('playhead'),
};

const state = {
  ffmpeg: null,
  ffmpegLoaded: false,
  ffmpegLoading: null,
  isMultiThread: false,
  mode: 'trim',
  mergeClips: [],
  activeMergeId: null,
  sourceFile: null,
  cachedInputName: null,
  previewUrl: null,
  exportUrl: null,
  duration: 0,
  trimStart: 0,
  trimEnd: 0,
  loopTrim: true,
  isExporting: false,
  thumbJobId: 0,
  dragMode: null,
  dragStartX: 0,
  dragInitialStart: 0,
  dragInitialEnd: 0,
};

// ---------- Formatting & Parsing ----------
function formatTime(sec, includeHours = false) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const cc = String(cs).padStart(2, '0');
  if (includeHours || hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}.${cc}`;
  }
  return `${mm}:${ss}.${cc}`;
}

function parseTimeInput(str) {
  const clean = str.trim();
  if (!clean) return NaN;
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return NaN;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return NaN;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ---------- FFmpeg Engine ----------
function setEngineStatus(status, text) {
  els.engineDot.className = `status-dot ${status}`;
  els.engineText.textContent = text;
}

async function ensureFFmpeg() {
  if (state.ffmpegLoaded) return state.ffmpeg;
  if (state.ffmpegLoading) return state.ffmpegLoading;

  state.ffmpegLoading = (async () => {
    setEngineStatus('loading', 'Engine: Loading…');
    const ffmpeg = new FFmpeg();
    ffmpeg.on('progress', ({ progress }) => {
      if (!state.isExporting) return;
      const pct = Math.max(0, Math.min(100, Math.round((progress || 0) * 100)));
      els.exportPercentText.textContent = `${pct}%`;
      els.exportProgressFill.style.width = `${pct}%`;
    });

    const useMT = Boolean(window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined');
    if (useMT) {
      try {
        await ffmpeg.load({
          coreURL: '/node_modules/@ffmpeg/core-mt/dist/esm/ffmpeg-core.js',
          wasmURL: '/node_modules/@ffmpeg/core-mt/dist/esm/ffmpeg-core.wasm',
          workerURL: '/node_modules/@ffmpeg/core-mt/dist/esm/ffmpeg-core.worker.js',
        });
        state.isMultiThread = true;
      } catch (mtErr) {
        console.warn('Multi-thread FFmpeg failed, falling back to single-thread:', mtErr);
        await ffmpeg.load({
          coreURL: '/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js',
          wasmURL: '/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm',
        });
        state.isMultiThread = false;
      }
    } else {
      await ffmpeg.load({
        coreURL: '/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js',
        wasmURL: '/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm',
      });
      state.isMultiThread = false;
    }

    state.ffmpeg = ffmpeg;
    state.ffmpegLoaded = true;
    setEngineStatus('ready', state.isMultiThread ? 'Engine: Ready (Multi-Thread)' : 'Engine: Ready');
    return ffmpeg;
  })().catch((err) => {
    state.ffmpegLoading = null;
    setEngineStatus('error', 'Engine: Error');
    throw err;
  });

  return state.ffmpegLoading;
}

// ---------- File Loading & Universal Fallback ----------
function resetEditor() {
  if (state.isExporting) return;
  state.thumbJobId++;
  els.video.pause();
  els.video.removeAttribute('src');
  els.video.load();

  if (state.previewUrl) {
    URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = null;
  }
  if (state.exportUrl) {
    URL.revokeObjectURL(state.exportUrl);
    state.exportUrl = null;
  }
  if (state.ffmpegLoaded && state.cachedInputName) {
    state.ffmpeg.deleteFile(state.cachedInputName).catch(() => {});
  }

  state.cachedInputName = null;
  state.sourceFile = null;
  state.duration = 0;
  state.trimStart = 0;
  state.trimEnd = 0;

  state.mergeClips.forEach((c) => {
    if (c.previewUrl) URL.revokeObjectURL(c.previewUrl);
  });
  state.mergeClips = [];
  state.activeMergeId = null;
  renderMergeList();

  els.video.hidden = true;
  els.dropzone.hidden = false;
  els.fileMetaBar.hidden = true;
  els.addClipTopBtn.hidden = true;
  els.closeVideoBtn.hidden = true;
  els.downloadCard.hidden = true;
  els.exportProgressCard.hidden = true;
  els.openBtnLabel.textContent = 'Open Video';
  els.playIcon.hidden = false;
  els.pauseIcon.hidden = true;
  els.currentTimeDisplay.textContent = '00:00.00';
  els.totalTimeDisplay.textContent = '00:00.00';
  els.trimDurationDisplay.textContent = '00:00.00';
  els.trimStartInput.value = '00:00:00.00';
  els.trimEndInput.value = '00:00:00.00';
  els.filmstrip.innerHTML = '';
  els.timelineRuler.innerHTML = '';

  enableControls(false);
}

async function handleFileSelected(file) {
  if (!file) return;
  els.video.pause();
  els.playIcon.hidden = false;
  els.pauseIcon.hidden = true;

  if (state.ffmpegLoaded && state.cachedInputName) {
    state.ffmpeg.deleteFile(state.cachedInputName).catch(() => {});
  }
  state.cachedInputName = null;
  state.sourceFile = file;

  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  if (state.exportUrl) {
    URL.revokeObjectURL(state.exportUrl);
    state.exportUrl = null;
  }
  els.downloadCard.hidden = true;
  els.exportProgressCard.hidden = true;

  els.dropzone.hidden = true;
  els.video.hidden = false;
  els.addClipTopBtn.hidden = false;
  els.closeVideoBtn.hidden = false;
  els.openBtnLabel.textContent = 'Replace Video';

  els.fileMetaBar.hidden = false;
  els.metaFileName.textContent = file.name;
  els.metaSize.textContent = formatBytes(file.size);
  els.metaResolution.textContent = 'Loading…';
  els.metaDuration.textContent = '—';

  const nativeUrl = URL.createObjectURL(file);
  const nativeOk = await tryLoadVideoElement(nativeUrl);

  if (nativeOk) {
    state.previewUrl = nativeUrl;
    onVideoReady();
  } else {
    URL.revokeObjectURL(nativeUrl);
    await transcodePreviewProxy(file);
  }
}

function tryLoadVideoElement(url) {
  return new Promise((resolve) => {
    const v = els.video;
    let settled = false;

    const cleanup = () => {
      v.removeEventListener('loadeddata', onLoaded);
      v.removeEventListener('error', onError);
    };

    const onLoaded = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(v.videoWidth > 0 && Number.isFinite(v.duration) && v.duration > 0);
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(false);
    };

    v.addEventListener('loadeddata', onLoaded);
    v.addEventListener('error', onError);
    v.src = url;
    v.load();

    setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(v.videoWidth > 0 && Number.isFinite(v.duration) && v.duration > 0);
      }
    }, 5000);
  });
}

async function transcodePreviewProxy(file) {
  els.stageOverlay.hidden = false;
  els.overlayTitle.textContent = 'Preparing universal preview…';
  els.overlaySub.textContent = `Converting ${file.name} for browser playback`;

  try {
    const ffmpeg = await ensureFFmpeg();
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
    const inputName = `source_input.${ext}`;
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    state.cachedInputName = inputName;

    await ffmpeg.exec([
      '-i', inputName,
      '-vf', "scale='min(960,iw)':-2",
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '28',
      '-c:a', 'aac',
      '-movflags', '+faststart',
      'preview_proxy.mp4',
    ]);

    const data = await ffmpeg.readFile('preview_proxy.mp4');
    await ffmpeg.deleteFile('preview_proxy.mp4').catch(() => {});

    const blob = new Blob([data.buffer], { type: 'video/mp4' });
    state.previewUrl = URL.createObjectURL(blob);
    const ok = await tryLoadVideoElement(state.previewUrl);
    if (!ok) throw new Error('Unable to decode video preview.');
    onVideoReady();
  } catch (err) {
    console.error(err);
    els.overlayTitle.textContent = 'Could not preview video';
    els.overlaySub.textContent = err.message || 'Unsupported or corrupted media file.';
    setTimeout(() => {
      els.stageOverlay.hidden = true;
    }, 3000);
    return;
  }

  els.stageOverlay.hidden = true;
}

function onVideoReady() {
  const v = els.video;
  state.duration = v.duration;
  state.trimStart = 0;
  state.trimEnd = v.duration;

  els.metaResolution.textContent = `${v.videoWidth}×${v.videoHeight}`;
  els.metaDuration.textContent = formatTime(state.duration);
  els.totalTimeDisplay.textContent = formatTime(state.duration);

  enableControls(true);
  renderRuler();
  updateTrimUI();
  updatePlayheadUI();
  generateFilmstrip(state.previewUrl, state.duration);

  // Pre-warm FFmpeg in the background so export is instant
  ensureFFmpeg().catch(() => {});
}

function enableControls(enabled) {
  const controls = [
    els.topExportBtn,
    els.exportBtn,
    els.jumpInBtn,
    els.stepBackBtn,
    els.playPauseBtn,
    els.stepFwdBtn,
    els.jumpOutBtn,
    els.loopTrimBtn,
    els.playbackSpeedSelect,
    els.mutePreviewBtn,
    els.resetTrimBtn,
    els.trimStartInput,
    els.trimEndInput,
    els.setInBtn,
    els.setOutBtn,
    els.exportFormat,
    els.trimMethod,
    els.exportQuality,
    els.exportResolution,
    els.exportAudio,
  ];
  controls.forEach((el) => {
    el.disabled = !enabled;
  });
  els.trimSelection.hidden = !enabled;
  els.playhead.hidden = !enabled;
  syncExportOptionStates();
}

// ---------- Filmstrip & Ruler ----------
function renderRuler() {
  const d = state.duration;
  if (!d) return;
  els.timelineRuler.innerHTML = '';
  const ticks = 8;
  for (let i = 0; i <= ticks; i++) {
    const pct = (i / ticks) * 100;
    const t = (i / ticks) * d;
    const el = document.createElement('div');
    el.className = 'ruler-tick';
    el.style.left = `${pct}%`;
    if (i === 0) el.style.transform = 'translateX(0)';
    if (i === ticks) el.style.transform = 'translateX(-100%)';
    el.textContent = formatTime(t);
    els.timelineRuler.appendChild(el);
  }
}

async function generateFilmstrip(url, duration) {
  const jobId = ++state.thumbJobId;
  els.filmstrip.innerHTML = '';
  const count = 12;

  const offscreen = document.createElement('video');
  offscreen.muted = true;
  offscreen.playsInline = true;
  offscreen.preload = 'auto';
  offscreen.src = url;

  await new Promise((resolve) => {
    offscreen.onloadeddata = resolve;
    offscreen.onerror = resolve;
  });

  if (jobId !== state.thumbJobId || !offscreen.videoWidth) return;

  const canvas = document.createElement('canvas');
  const aspect = offscreen.videoWidth / offscreen.videoHeight;
  canvas.height = 84;
  canvas.width = Math.max(60, Math.round(84 * aspect));
  const ctx = canvas.getContext('2d');

  for (let i = 0; i < count; i++) {
    if (jobId !== state.thumbJobId) return;
    const targetTime = Math.min(duration - 0.05, (i / count) * duration + 0.05);
    await seekOffscreen(offscreen, Math.max(0, targetTime));
    if (jobId !== state.thumbJobId) return;

    ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
    const img = document.createElement('img');
    img.src = canvas.toDataURL('image/jpeg', 0.6);
    img.alt = '';
    els.filmstrip.appendChild(img);
  }
}

function seekOffscreen(video, time) {
  return new Promise((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = time;
  });
}

// ---------- Trim & Playhead UI ----------
function updateTrimUI() {
  const d = state.duration || 1;
  const startPct = (state.trimStart / d) * 100;
  const endPct = (state.trimEnd / d) * 100;

  els.trimSelection.style.left = `${startPct}%`;
  els.trimSelection.style.width = `${Math.max(0.5, endPct - startPct)}%`;
  els.dimLeft.style.width = `${startPct}%`;
  els.dimRight.style.width = `${100 - endPct}%`;

  els.trimStartInput.value = formatTime(state.trimStart, true);
  els.trimEndInput.value = formatTime(state.trimEnd, true);
  els.tooltipLeft.textContent = formatTime(state.trimStart);
  els.tooltipRight.textContent = formatTime(state.trimEnd);
  els.trimDurationDisplay.textContent = formatTime(Math.max(0, state.trimEnd - state.trimStart));
}

function updatePlayheadUI() {
  const d = state.duration || 1;
  const t = els.video.currentTime || 0;
  const pct = Math.max(0, Math.min(100, (t / d) * 100));
  els.playhead.style.left = `${pct}%`;
  els.currentTimeDisplay.textContent = formatTime(t);
}

// ---------- Timeline Pointer Dragging ----------
function getTimeFromClientX(clientX) {
  const rect = els.timelineTrack.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  return ratio * state.duration;
}

els.handleLeft.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  state.dragMode = 'left';
  els.handleLeft.classList.add('dragging');
  els.handleLeft.setPointerCapture(e.pointerId);
});

els.handleRight.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  state.dragMode = 'right';
  els.handleRight.classList.add('dragging');
  els.handleRight.setPointerCapture(e.pointerId);
});

els.trimBody.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  state.dragMode = 'pan';
  state.dragStartX = e.clientX;
  state.dragInitialStart = state.trimStart;
  state.dragInitialEnd = state.trimEnd;
  els.trimBody.setPointerCapture(e.pointerId);
});

els.timelineTrack.addEventListener('pointerdown', (e) => {
  if (!state.duration) return;
  state.dragMode = 'scrub';
  els.timelineTrack.setPointerCapture(e.pointerId);
  els.video.currentTime = getTimeFromClientX(e.clientX);
  updatePlayheadUI();
});

window.addEventListener('pointermove', (e) => {
  if (!state.dragMode || !state.duration) return;
  const minGap = Math.min(0.2, state.duration * 0.02);

  if (state.dragMode === 'left') {
    const t = getTimeFromClientX(e.clientX);
    state.trimStart = Math.max(0, Math.min(t, state.trimEnd - minGap));
    els.video.currentTime = state.trimStart;
    updateTrimUI();
    updatePlayheadUI();
  } else if (state.dragMode === 'right') {
    const t = getTimeFromClientX(e.clientX);
    state.trimEnd = Math.min(state.duration, Math.max(t, state.trimStart + minGap));
    els.video.currentTime = state.trimEnd;
    updateTrimUI();
    updatePlayheadUI();
  } else if (state.dragMode === 'pan') {
    const rect = els.timelineTrack.getBoundingClientRect();
    const deltaT = ((e.clientX - state.dragStartX) / rect.width) * state.duration;
    const span = state.dragInitialEnd - state.dragInitialStart;
    let newStart = state.dragInitialStart + deltaT;
    newStart = Math.max(0, Math.min(newStart, state.duration - span));
    state.trimStart = newStart;
    state.trimEnd = newStart + span;
    updateTrimUI();
  } else if (state.dragMode === 'scrub') {
    els.video.currentTime = getTimeFromClientX(e.clientX);
    updatePlayheadUI();
  }
});

window.addEventListener('pointerup', () => {
  state.dragMode = null;
  els.handleLeft.classList.remove('dragging');
  els.handleRight.classList.remove('dragging');
});

// ---------- Transport & Player Events ----------
function togglePlay() {
  if (!state.duration) return;
  if (els.video.paused) {
    if (state.loopTrim && (els.video.currentTime < state.trimStart || els.video.currentTime >= state.trimEnd - 0.04)) {
      els.video.currentTime = state.trimStart;
    }
    els.video.play();
  } else {
    els.video.pause();
  }
}

els.playPauseBtn.addEventListener('click', togglePlay);
els.video.addEventListener('click', togglePlay);

els.video.addEventListener('play', () => {
  els.playIcon.hidden = true;
  els.pauseIcon.hidden = false;
});

els.video.addEventListener('pause', () => {
  els.playIcon.hidden = false;
  els.pauseIcon.hidden = true;
});

els.video.addEventListener('timeupdate', () => {
  if (state.loopTrim && !els.video.paused && els.video.currentTime >= state.trimEnd) {
    els.video.currentTime = state.trimStart;
  }
  updatePlayheadUI();
});

els.jumpInBtn.addEventListener('click', () => {
  els.video.currentTime = state.trimStart;
  updatePlayheadUI();
});

els.jumpOutBtn.addEventListener('click', () => {
  els.video.currentTime = state.trimEnd;
  updatePlayheadUI();
});

els.stepBackBtn.addEventListener('click', () => {
  els.video.pause();
  els.video.currentTime = Math.max(0, els.video.currentTime - 1 / 30);
  updatePlayheadUI();
});

els.stepFwdBtn.addEventListener('click', () => {
  els.video.pause();
  els.video.currentTime = Math.min(state.duration, els.video.currentTime + 1 / 30);
  updatePlayheadUI();
});

els.loopTrimBtn.addEventListener('click', () => {
  state.loopTrim = !state.loopTrim;
  els.loopTrimBtn.classList.toggle('active', state.loopTrim);
});

els.playbackSpeedSelect.addEventListener('change', () => {
  els.video.playbackRate = Number(els.playbackSpeedSelect.value);
});

els.mutePreviewBtn.addEventListener('click', () => {
  els.video.muted = !els.video.muted;
  els.volOnIcon.hidden = els.video.muted;
  els.volOffIcon.hidden = !els.video.muted;
});

// ---------- Trim Input Controls ----------
els.setInBtn.addEventListener('click', () => {
  const t = els.video.currentTime;
  if (t < state.trimEnd - 0.1) {
    state.trimStart = t;
    updateTrimUI();
  }
});

els.setOutBtn.addEventListener('click', () => {
  const t = els.video.currentTime;
  if (t > state.trimStart + 0.1) {
    state.trimEnd = t;
    updateTrimUI();
  }
});

els.resetTrimBtn.addEventListener('click', () => {
  state.trimStart = 0;
  state.trimEnd = state.duration;
  updateTrimUI();
});

els.trimStartInput.addEventListener('change', () => {
  const parsed = parseTimeInput(els.trimStartInput.value);
  if (Number.isFinite(parsed) && parsed >= 0 && parsed < state.trimEnd - 0.1) {
    state.trimStart = parsed;
    els.video.currentTime = parsed;
    updatePlayheadUI();
  }
  updateTrimUI();
});

els.trimEndInput.addEventListener('change', () => {
  const parsed = parseTimeInput(els.trimEndInput.value);
  if (Number.isFinite(parsed) && parsed <= state.duration && parsed > state.trimStart + 0.1) {
    state.trimEnd = parsed;
    els.video.currentTime = parsed;
    updatePlayheadUI();
  }
  updateTrimUI();
});

// ---------- Export Options Sync ----------
function syncExportOptionStates() {
  const fmt = els.exportFormat.value;
  const isMerge = state.mode === 'merge';
  const isAudioOnly = fmt === 'mp3';
  const isGif = fmt === 'gif';
  const isCopy = els.trimMethod.value === 'copy';

  els.trimSection.hidden = isMerge;
  els.mergeSection.hidden = !isMerge;
  els.trimMethodGroup.hidden = isMerge;
  els.mergeMethodGroup.hidden = !isMerge;

  if (isMerge) {
    if (isAudioOnly || isGif) {
      els.exportFormat.value = 'mp4';
    }
    const mergeIsCopy = els.mergeMethod.value === 'copy';
    els.exportFormat.disabled = state.mergeClips.length === 0;
    els.exportQuality.disabled = state.mergeClips.length === 0 || mergeIsCopy;
    els.exportResolution.disabled = state.mergeClips.length === 0 || mergeIsCopy;
    els.exportAudio.disabled = state.mergeClips.length === 0 || mergeIsCopy;
    els.videoOptionsRow.style.display = 'grid';
    els.audioOptionGroup.style.display = 'flex';
    els.mergeMethodHint.textContent = mergeIsCopy
      ? 'Instant lossless concat (requires matching codec, resolution & audio).'
      : 'Normalizes resolution, FPS & audio so any clips combine cleanly.';
    const readyToMerge = state.mergeClips.length >= 2 && !state.isExporting;
    els.exportBtn.disabled = !readyToMerge;
    els.topExportBtn.disabled = !readyToMerge;
    els.exportBtn.textContent = `Merge & Export (${state.mergeClips.length} Clips)`;
    return;
  }

  els.exportBtn.textContent = 'Export Trimmed Video';
  const hasVideo = Boolean(state.duration);
  els.exportBtn.disabled = !hasVideo || state.isExporting;
  els.topExportBtn.disabled = !hasVideo || state.isExporting;

  if (isAudioOnly || isGif) {
    els.trimMethod.value = 'encode';
  }
  if (els.exportResolution.value !== 'original') {
    els.trimMethod.value = 'encode';
  }

  els.videoOptionsRow.style.display = isAudioOnly ? 'none' : 'grid';
  els.audioOptionGroup.style.display = isAudioOnly || isGif ? 'none' : 'flex';

  const forceEncode = els.trimMethod.value === 'encode';
  els.exportQuality.disabled = !state.duration || (!forceEncode && !isGif);
  els.exportResolution.disabled = !state.duration || !forceEncode || isAudioOnly;

  if (isCopy && !isAudioOnly && !isGif) {
    els.trimMethodHint.textContent = 'Instant lossless cut (keyframe-aligned, original codec).';
  } else {
    els.trimMethodHint.textContent = 'Frame-exact cut with custom format, quality & scaling.';
  }
}

els.exportFormat.addEventListener('change', syncExportOptionStates);
els.trimMethod.addEventListener('change', syncExportOptionStates);
els.mergeMethod.addEventListener('change', syncExportOptionStates);

// ---------- Mode & Merge Queue Management ----------
function setMode(mode) {
  state.mode = mode;
  els.modeTrimTab.classList.toggle('active', mode === 'trim');
  els.modeMergeTab.classList.toggle('active', mode === 'merge');
  els.modeTrimTab.setAttribute('aria-selected', String(mode === 'trim'));
  els.modeMergeTab.setAttribute('aria-selected', String(mode === 'merge'));

  // Seed merge queue with currently loaded single video if switching to Merge
  if (mode === 'merge' && state.mergeClips.length === 0 && state.sourceFile) {
    state.mergeClips.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      file: state.sourceFile,
      name: state.sourceFile.name,
      size: state.sourceFile.size,
      duration: state.duration || 0,
      width: els.video.videoWidth || 0,
      height: els.video.videoHeight || 0,
      previewUrl: state.previewUrl,
    });
    state.activeMergeId = state.mergeClips[0].id;
    renderMergeList();
  }

  syncExportOptionStates();
}

els.modeTrimTab.addEventListener('click', () => setMode('trim'));
els.modeMergeTab.addEventListener('click', () => setMode('merge'));

function probeNativeVideoMeta(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve({
        ok,
        url,
        duration: ok && Number.isFinite(v.duration) ? v.duration : 0,
        width: ok ? v.videoWidth : 0,
        height: ok ? v.videoHeight : 0,
      });
    };

    v.onloadedmetadata = () => finish(v.videoWidth > 0 && Number.isFinite(v.duration));
    v.onerror = () => finish(false);
    v.src = url;
    setTimeout(() => finish(v.videoWidth > 0 && Number.isFinite(v.duration)), 2500);
  });
}

async function addMergeClips(files) {
  const fileList = Array.from(files || []).filter(Boolean);
  if (fileList.length === 0) return;

  setMode('merge');
  els.dropzone.hidden = true;
  els.video.hidden = false;
  els.addClipTopBtn.hidden = false;
  els.closeVideoBtn.hidden = false;
  els.openBtnLabel.textContent = 'Replace Video';

  for (const file of fileList) {
    const meta = await probeNativeVideoMeta(file);
    const clip = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`,
      file,
      name: file.name,
      size: file.size,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      previewUrl: meta.ok ? meta.url : null,
    };
    if (!meta.ok) URL.revokeObjectURL(meta.url);
    state.mergeClips.push(clip);
    if (!state.activeMergeId) {
      await previewMergeClip(clip);
    }
  }

  renderMergeList();
  syncExportOptionStates();
}

async function previewMergeClip(clip) {
  state.activeMergeId = clip.id;
  state.sourceFile = clip.file;
  els.fileMetaBar.hidden = false;
  els.metaFileName.textContent = clip.name;
  els.metaSize.textContent = formatBytes(clip.size);

  if (clip.previewUrl) {
    const ok = await tryLoadVideoElement(clip.previewUrl);
    if (ok) {
      state.previewUrl = clip.previewUrl;
      onVideoReady();
    }
  } else {
    els.metaResolution.textContent = `${clip.width || '?'}×${clip.height || '?'}`;
    els.metaDuration.textContent = clip.duration ? formatTime(clip.duration) : 'Non-native';
  }
  renderMergeList();
}

function renderMergeList() {
  els.mergeCountBadge.textContent = String(state.mergeClips.length);
  const totalSec = state.mergeClips.reduce((sum, c) => sum + (c.duration || 0), 0);
  els.mergeTotalDuration.textContent = formatTime(totalSec);

  if (state.mergeClips.length === 0) {
    els.mergeClipList.innerHTML =
      '<div class="merge-empty">Import 2 or more videos to merge them in order.</div>';
    return;
  }

  els.mergeClipList.innerHTML = '';
  state.mergeClips.forEach((clip, idx) => {
    const row = document.createElement('div');
    row.className = `merge-item${clip.id === state.activeMergeId ? ' active' : ''}`;

    const indexEl = document.createElement('span');
    indexEl.className = 'merge-index';
    indexEl.textContent = String(idx + 1);

    const infoEl = document.createElement('div');
    infoEl.className = 'merge-item-info';

    const nameEl = document.createElement('span');
    nameEl.className = 'merge-item-name';
    nameEl.textContent = clip.name;

    const metaEl = document.createElement('span');
    metaEl.className = 'merge-item-meta';
    const durStr = clip.duration ? formatTime(clip.duration) : 'Auto';
    const resStr = clip.width && clip.height ? `${clip.width}×${clip.height}` : formatBytes(clip.size);
    metaEl.textContent = `${durStr} • ${resStr}`;

    infoEl.append(nameEl, metaEl);

    const actionsEl = document.createElement('div');
    actionsEl.className = 'merge-item-actions';

    const upBtn = document.createElement('button');
    upBtn.className = 'mini-icon-btn';
    upBtn.type = 'button';
    upBtn.title = 'Move Up';
    upBtn.textContent = '↑';
    upBtn.disabled = idx === 0;
    upBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      [state.mergeClips[idx - 1], state.mergeClips[idx]] = [state.mergeClips[idx], state.mergeClips[idx - 1]];
      renderMergeList();
    });

    const downBtn = document.createElement('button');
    downBtn.className = 'mini-icon-btn';
    downBtn.type = 'button';
    downBtn.title = 'Move Down';
    downBtn.textContent = '↓';
    downBtn.disabled = idx === state.mergeClips.length - 1;
    downBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      [state.mergeClips[idx], state.mergeClips[idx + 1]] = [state.mergeClips[idx + 1], state.mergeClips[idx]];
      renderMergeList();
    });

    const rmBtn = document.createElement('button');
    rmBtn.className = 'mini-icon-btn danger';
    rmBtn.type = 'button';
    rmBtn.title = 'Remove Clip';
    rmBtn.textContent = '×';
    rmBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const [removed] = state.mergeClips.splice(idx, 1);
      if (removed?.previewUrl && removed.previewUrl !== state.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      if (state.activeMergeId === removed?.id) {
        state.activeMergeId = state.mergeClips[0]?.id || null;
        if (state.mergeClips[0]) previewMergeClip(state.mergeClips[0]);
      }
      renderMergeList();
      syncExportOptionStates();
    });

    actionsEl.append(upBtn, downBtn, rmBtn);
    row.append(indexEl, infoEl, actionsEl);
    row.addEventListener('click', () => previewMergeClip(clip));
    els.mergeClipList.appendChild(row);
  });
}

// ---------- Export Pipeline ----------
async function exportVideo() {
  if (state.mode === 'merge') {
    return mergeAndExport();
  }
  if (!state.sourceFile || state.isExporting) return;

  state.isExporting = true;
  els.exportBtn.disabled = true;
  els.topExportBtn.disabled = true;
  els.downloadCard.hidden = true;
  els.exportProgressCard.hidden = false;
  els.exportStatusText.textContent = 'Initializing FFmpeg…';
  els.exportPercentText.textContent = '0%';
  els.exportProgressFill.style.width = '0%';

  try {
    const ffmpeg = await ensureFFmpeg();
    const srcExt = (state.sourceFile.name.split('.').pop() || 'mp4').toLowerCase();
    const inputName = state.cachedInputName || `source_input.${srcExt}`;
    const fmt = els.exportFormat.value;
    const method = els.trimMethod.value;
    const quality = els.exportQuality.value;
    const resolution = els.exportResolution.value;
    const audioMode = els.exportAudio.value;

    const baseName = state.sourceFile.name.replace(/\.[^/.]+$/, '');
    const outFileName = `${baseName}_trimmed.${fmt}`;
    const outputName = `output.${fmt}`;

    if (!state.cachedInputName) {
      els.exportStatusText.textContent = 'Loading video into memory…';
      await ffmpeg.writeFile(inputName, await fetchFile(state.sourceFile));
      state.cachedInputName = inputName;
    }

    const startStr = state.trimStart.toFixed(3);
    const durStr = Math.max(0.1, state.trimEnd - state.trimStart).toFixed(3);
    const args = [];

    if (method === 'copy' && fmt !== 'gif' && fmt !== 'mp3' && resolution === 'original') {
      args.push('-ss', startStr, '-i', inputName, '-t', durStr, '-c:v', 'copy');
      if (audioMode === 'mute') {
        args.push('-an');
      } else {
        args.push('-c:a', 'copy');
      }
      if (fmt === 'mp4' || fmt === 'mov') {
        args.push('-movflags', '+faststart');
      }
      args.push(outputName);
    } else {
      args.push('-ss', startStr, '-i', inputName, '-t', durStr);

      if (fmt === 'mp3') {
        args.push('-vn', '-c:a', 'libmp3lame', '-q:a', '2', outputName);
      } else if (fmt === 'gif') {
        const scaleFilter = resolution === 'original' ? 'iw:-1' : `-2:${resolution}`;
        args.push(
          '-vf',
          `fps=12,scale=${scaleFilter}:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
          outputName
        );
      } else {
        if (resolution !== 'original') {
          args.push('-vf', `scale=-2:${resolution}`);
        }

        if (fmt === 'webm') {
          const crf = quality === 'high' ? '24' : quality === 'balanced' ? '32' : '40';
          args.push('-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '4', '-crf', crf, '-b:v', '0');
          if (audioMode === 'mute') {
            args.push('-an');
          } else {
            args.push('-c:a', 'libopus');
          }
        } else {
          // mp4 or mov
          const crf = quality === 'high' ? '18' : quality === 'balanced' ? '23' : '29';
          const preset = quality === 'high' ? 'superfast' : 'ultrafast';
          args.push('-c:v', 'libx264', '-preset', preset, '-crf', crf);
          if (audioMode === 'mute') {
            args.push('-an');
          } else {
            args.push('-c:a', 'aac', '-b:a', '160k');
          }
          args.push('-movflags', '+faststart');
        }
        args.push(outputName);
      }
    }

    els.exportStatusText.textContent =
      method === 'copy' ? 'Fast stream copying…' : 'Trimming & encoding…';
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode}. Try switching Trim Mode to "Accurate Re-encode".`);
    }

    const data = await ffmpeg.readFile(outputName);
    await ffmpeg.deleteFile(outputName).catch(() => {});

    const mimeMap = {
      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
      gif: 'image/gif',
      mp3: 'audio/mpeg',
    };
    const blob = new Blob([data.buffer], { type: mimeMap[fmt] || 'application/octet-stream' });

    if (state.exportUrl) URL.revokeObjectURL(state.exportUrl);
    state.exportUrl = URL.createObjectURL(blob);

    els.exportPercentText.textContent = '100%';
    els.exportProgressFill.style.width = '100%';
    els.exportStatusText.textContent = 'Export complete!';

    els.exportedFileName.textContent = outFileName;
    els.exportedFileSize.textContent = formatBytes(blob.size);
    els.downloadLink.href = state.exportUrl;
    els.downloadLink.download = outFileName;
    els.downloadCard.hidden = false;
  } catch (err) {
    console.error(err);
    els.exportStatusText.textContent = `Error: ${err.message}`;
  } finally {
    state.isExporting = false;
    syncExportOptionStates();
  }
}

async function mergeAndExport() {
  if (state.mergeClips.length < 2 || state.isExporting) return;

  state.isExporting = true;
  els.exportBtn.disabled = true;
  els.topExportBtn.disabled = true;
  els.downloadCard.hidden = true;
  els.exportProgressCard.hidden = false;
  els.exportStatusText.textContent = 'Initializing FFmpeg…';
  els.exportPercentText.textContent = '0%';
  els.exportProgressFill.style.width = '0%';

  const tempFiles = [];
  try {
    const ffmpeg = await ensureFFmpeg();
    const fmt = els.exportFormat.value === 'gif' || els.exportFormat.value === 'mp3' ? 'mp4' : els.exportFormat.value;
    const method = els.mergeMethod.value;
    const quality = els.exportQuality.value;
    const resolution = els.exportResolution.value;
    const audioMode = els.exportAudio.value;

    const outFileName = `merged_video.${fmt}`;
    const outputName = `merged_output.${fmt}`;
    tempFiles.push(outputName, 'concat.txt');

    if (method === 'copy') {
      const lines = [];
      for (let i = 0; i < state.mergeClips.length; i++) {
        const clip = state.mergeClips[i];
        const ext = (clip.name.split('.').pop() || 'mp4').toLowerCase();
        const inName = `m_in_${i}.${ext}`;
        tempFiles.push(inName);
        els.exportStatusText.textContent = `Loading clip ${i + 1}/${state.mergeClips.length}…`;
        await ffmpeg.writeFile(inName, await fetchFile(clip.file));
        lines.push(`file '${inName}'`);
      }
      await ffmpeg.writeFile('concat.txt', lines.join('\n'));
      els.exportStatusText.textContent = 'Fast concatenating clips…';
      const args = ['-f', 'concat', '-safe', '0', '-i', 'concat.txt', '-c', 'copy'];
      if (fmt === 'mp4' || fmt === 'mov') args.push('-movflags', '+faststart');
      args.push(outputName);
      const code = await ffmpeg.exec(args);
      if (code !== 0) {
        throw new Error('Fast Concat failed (clips differ in codec/size). Switch Merge Mode to "Universal Merge".');
      }
    } else {
      // Determine target dimensions (even numbers required by libx264)
      let targetW = 1280;
      let targetH = 720;
      const firstWithDims = state.mergeClips.find((c) => c.width > 0 && c.height > 0);
      if (resolution !== 'original') {
        targetH = Number(resolution);
        const aspect = firstWithDims ? firstWithDims.width / firstWithDims.height : 16 / 9;
        targetW = Math.max(2, Math.round((targetH * aspect) / 2) * 2);
      } else if (firstWithDims) {
        targetW = Math.max(2, Math.floor(firstWithDims.width / 2) * 2);
        targetH = Math.max(2, Math.floor(firstWithDims.height / 2) * 2);
      }

      const crf = quality === 'high' ? '19' : quality === 'balanced' ? '23' : '29';
      const preset = quality === 'high' ? 'superfast' : 'ultrafast';
      const normLines = [];

      for (let i = 0; i < state.mergeClips.length; i++) {
        const clip = state.mergeClips[i];
        const ext = (clip.name.split('.').pop() || 'mp4').toLowerCase();
        const inName = `m_in_${i}.${ext}`;
        const normName = `norm_${i}.ts`;
        tempFiles.push(inName, normName);

        els.exportStatusText.textContent = `Preparing clip ${i + 1}/${state.mergeClips.length}…`;
        els.exportPercentText.textContent = `${Math.round((i / state.mergeClips.length) * 85)}%`;
        els.exportProgressFill.style.width = `${Math.round((i / state.mergeClips.length) * 85)}%`;

        await ffmpeg.writeFile(inName, await fetchFile(clip.file));

        const vf = `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p`;
        const baseArgs = ['-i', inName, '-vf', vf, '-c:v', 'libx264', '-preset', preset, '-crf', crf];

        let code = 1;
        if (audioMode === 'mute') {
          code = await ffmpeg.exec([...baseArgs, '-an', '-f', 'mpegts', normName]);
        } else {
          // Try normalizing with existing audio first
          code = await ffmpeg.exec([
            ...baseArgs,
            '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '160k',
            '-f', 'mpegts', normName,
          ]);
          // If clip has no audio stream, inject silent stereo track so concat stays aligned
          if (code !== 0) {
            code = await ffmpeg.exec([
              '-i', inName,
              '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
              '-shortest',
              '-vf', vf,
              '-c:v', 'libx264', '-preset', preset, '-crf', crf,
              '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '160k',
              '-f', 'mpegts', normName,
            ]);
          }
        }

        if (code !== 0) {
          throw new Error(`Failed to process clip "${clip.name}" (exit ${code}).`);
        }
        await ffmpeg.deleteFile(inName).catch(() => {});
        normLines.push(`file '${normName}'`);
      }

      await ffmpeg.writeFile('concat.txt', normLines.join('\n'));
      els.exportStatusText.textContent = 'Stitching all clips together…';
      els.exportPercentText.textContent = '90%';
      els.exportProgressFill.style.width = '90%';

      let finalArgs;
      if (fmt === 'webm') {
        finalArgs = [
          '-f', 'concat', '-safe', '0', '-i', 'concat.txt',
          '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '4', '-crf', '30', '-b:v', '0',
          ...(audioMode === 'mute' ? ['-an'] : ['-c:a', 'libopus']),
          outputName,
        ];
      } else {
        finalArgs = [
          '-f', 'concat', '-safe', '0', '-i', 'concat.txt',
          '-c', 'copy',
          ...(audioMode === 'mute' ? [] : ['-bsf:a', 'aac_adtstoasc']),
          '-movflags', '+faststart',
          outputName,
        ];
      }

      const stitchCode = await ffmpeg.exec(finalArgs);
      if (stitchCode !== 0) {
        throw new Error(`Stitching failed with exit code ${stitchCode}.`);
      }
    }

    const data = await ffmpeg.readFile(outputName);
    const mimeMap = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
    const blob = new Blob([data.buffer], { type: mimeMap[fmt] || 'video/mp4' });

    if (state.exportUrl) URL.revokeObjectURL(state.exportUrl);
    state.exportUrl = URL.createObjectURL(blob);

    els.exportPercentText.textContent = '100%';
    els.exportProgressFill.style.width = '100%';
    els.exportStatusText.textContent = 'Merge complete!';

    els.exportedFileName.textContent = outFileName;
    els.exportedFileSize.textContent = formatBytes(blob.size);
    els.downloadLink.href = state.exportUrl;
    els.downloadLink.download = outFileName;
    els.downloadCard.hidden = false;
  } catch (err) {
    console.error(err);
    els.exportStatusText.textContent = `Error: ${err.message}`;
  } finally {
    for (const f of tempFiles) {
      if (state.ffmpegLoaded) state.ffmpeg.deleteFile(f).catch(() => {});
    }
    state.isExporting = false;
    syncExportOptionStates();
  }
}

els.exportBtn.addEventListener('click', exportVideo);
els.topExportBtn.addEventListener('click', exportVideo);
els.closeVideoBtn.addEventListener('click', resetEditor);
els.trimAnotherBtn.addEventListener('click', resetEditor);

// ---------- File Input & Drag/Drop ----------
els.fileInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length > 1) {
    state.mergeClips = [];
    state.activeMergeId = null;
    addMergeClips(files);
  } else if (files.length === 1) {
    if (state.mode === 'merge') {
      addMergeClips(files);
    } else {
      handleFileSelected(files[0]);
    }
  }
  e.target.value = '';
});

els.mergeAddInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length > 0) addMergeClips(files);
  e.target.value = '';
});

['dragenter', 'dragover'].forEach((evt) => {
  els.viewport.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropzone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((evt) => {
  els.viewport.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove('drag-over');
  });
});

els.viewport.addEventListener('drop', (e) => {
  const files = Array.from(e.dataTransfer?.files || []);
  if (files.length > 1 || (files.length === 1 && state.mode === 'merge')) {
    addMergeClips(files);
  } else if (files.length === 1) {
    handleFileSelected(files[0]);
  }
});

// ---------- Keyboard Shortcuts ----------
window.addEventListener('keydown', (e) => {
  if (!state.duration) return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'i' || e.key === 'I') {
    els.setInBtn.click();
  } else if (e.key === 'o' || e.key === 'O') {
    els.setOutBtn.click();
  } else if (e.key === 'l' || e.key === 'L') {
    els.loopTrimBtn.click();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    els.stepBackBtn.click();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    els.stepFwdBtn.click();
  } else if (e.key === 'Home') {
    e.preventDefault();
    els.jumpInBtn.click();
  } else if (e.key === 'End') {
    e.preventDefault();
    els.jumpOutBtn.click();
  }
});

// ---------- Auto-stop server when window closes ----------
window.addEventListener('pagehide', () => {
  navigator.sendBeacon('/__shutdown');
});
