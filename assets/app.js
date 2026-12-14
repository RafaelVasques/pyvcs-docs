function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme") || "dark";
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("pyvcs_theme", next);
}
(function() {
  const saved = localStorage.getItem("pyvcs_theme");
  if (saved) document.documentElement.setAttribute("data-theme", saved);
})();

function copyCode(btn) {
  const pre = btn.closest(".code-wrap").querySelector("pre code");
  navigator.clipboard.writeText(pre.innerText).then(() => {
    const old = btn.innerText;
    btn.innerText = "Copiado!";
    setTimeout(() => btn.innerText = old, 1400);
  });
}

function copyText(text, el) {
  navigator.clipboard.writeText(text).then(() => {
    const old = el.style.borderColor;
    el.style.borderColor = "#58d68d";
    setTimeout(() => el.style.borderColor = old, 800);
  });
}

function initSearch() {
  const input = document.getElementById("doc-search");
  const box = document.getElementById("search-results");
  if (!input || !box || !window.PYVCS_SEARCH_INDEX) return;

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { box.style.display = "none"; box.innerHTML = ""; return; }
    const hits = window.PYVCS_SEARCH_INDEX
      .filter(it => it.name.toLowerCase().includes(q) || it.summary.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q))
      .slice(0, 14);
    if (!hits.length) {
      box.innerHTML = "<div class='search-item'><small>Nenhum resultado encontrado.</small></div>";
      box.style.display = "block";
      return;
    }
    box.innerHTML = hits.map(it =>
      `<a class='search-item' href='${it.url}'><strong>${it.name}</strong><small>${it.cat} — ${it.summary}</small></a>`
    ).join("");
    box.style.display = "block";
  });

  document.addEventListener("click", (e) => {
    if (!box.contains(e.target) && e.target !== input) box.style.display = "none";
  });
}

function initSpriteStudio() {
  const grid = document.getElementById("sprite-grid");
  const out = document.getElementById("sprite-code");
  const statusEl = document.getElementById("studio-import-status");
  const canvas = document.getElementById("sprite-preview");
  const meta = document.getElementById("sprite-preview-meta");
  const framesListEl = document.getElementById("studio-frames-list");
  const inpHeight = document.getElementById("studio-height");
  const selMode = document.getElementById("studio-mode");
  const selKernel = document.getElementById("studio-kernel");
  const selColor = document.getElementById("studio-color");
  const selBg = document.getElementById("studio-bg");
  const selSpeed = document.getElementById("studio-speed");
  const chkMirror = document.getElementById("studio-mirror");
  const chkOnion = document.getElementById("studio-onion");
  const btnPlay = document.getElementById("studio-play-btn");
  if (!grid || !out || !canvas) return;

  const MODES = {
    X1:          { scaleX: 1, offsets: [0],          label: "Size.X1 (1x · 8 px)" },
    X2:          { scaleX: 2, offsets: [0],          label: "Size.X2 (2x · 16 px)" },
    X4:          { scaleX: 4, offsets: [0],          label: "Size.X4 (4x · 32 px)" },
    TWO_CLOSE:   { scaleX: 1, offsets: [0, 16],      label: "Size.TWO_CLOSE (2 cópias · 24 px)" },
    TWO_MED:     { scaleX: 1, offsets: [0, 32],      label: "Size.TWO_MED (2 cópias · 40 px)" },
    TWO_WIDE:    { scaleX: 1, offsets: [0, 64],      label: "Size.TWO_WIDE (2 cópias · 72 px)" },
    THREE_CLOSE: { scaleX: 1, offsets: [0, 16, 32],  label: "Size.THREE_CLOSE (3 cópias · 40 px)" },
    THREE_MED:   { scaleX: 1, offsets: [0, 32, 64],  label: "Size.THREE_MED (3 cópias · 72 px)" },
  };
  const COLORS = {
    WHITE:   "#ececec",
    YELLOW:  "#fcfc68",
    RED:     "#d44040",
    CYAN:    "#5cd6d6",
    GREEN:   "#58d68d",
    ORANGE:  "#f08c38",
    MAGENTA: "#d458c8",
    BLUE:    "#5c7cff",
  };
  const BGS = {
    BLACK:     "#000000",
    DARK_BLUE: "#000078",
    FOREST:    "#1e5c3a",
    NAVY:      "#122458",
  };

  const toMatrix = (rows) => rows.map(row => row.split("").map(c => c === "X"));
  let height = 8;
  let frames = [
    toMatrix([
      "...XX...",
      "..XXXX..",
      "..XXXX..",
      ".XXXXXX.",
      "XXXXXXXX",
      "XX.XX.XX",
      "...XX...",
      "..X..X..",
    ]),
    toMatrix([
      "...XX...",
      "..XXXX..",
      "..XXXX..",
      ".XXXXXX.",
      "XXXXXXXX",
      "XX.XX.XX",
      "..X..X..",
      ".X....X.",
    ]),
  ];
  let activeFrame = 0;
  let previewFrame = 0;
  let isPlaying = false;
  let playTimer = null;
  let painting = false;
  let paintVal = true;

  document.addEventListener("mouseup", () => { painting = false; });

  function getCurState() { return frames[activeFrame]; }

  function setStatus(msg, ok = true) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.style.color = ok ? "#58d68d" : "#f07178";
  }

  function resizeAllFrames(newH) {
    const h = Math.max(1, Math.min(48, parseInt(newH, 10) || 8));
    height = h;
    if (inpHeight) inpHeight.value = String(h);
    frames = frames.map(mat => {
      const next = [];
      for (let r = 0; r < h; r++) {
        next.push(r < mat.length ? mat[r].slice() : new Array(8).fill(false));
      }
      return next;
    });
    rebuildGrid();
    renderAll();
  }

  function renderFramesBar() {
    if (!framesListEl) return;
    framesListEl.innerHTML = "";
    frames.forEach((_, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "frame-pill" + (idx === activeFrame ? " active" : "");
      btn.textContent = `Q${idx + 1}`;
      btn.addEventListener("click", () => {
        activeFrame = idx;
        if (!isPlaying) previewFrame = idx;
        renderFramesBar();
        rebuildGrid();
        renderPreview();
      });
      framesListEl.appendChild(btn);
    });
  }

  function renderPreview() {
    const ctx = canvas.getContext("2d");
    const modeKey = selMode ? selMode.value : "X1";
    const mode = MODES[modeKey] || MODES.X1;
    const scaleY = (selKernel && selKernel.value === "2LK") ? 2 : 1;
    const fgKey = selColor ? selColor.value : "WHITE";
    const bgKey = selBg ? selBg.value : "DARK_BLUE";
    const mirror = !!(chkMirror && chkMirror.checked);
    const mat = frames[isPlaying ? (previewFrame % frames.length) : activeFrame] || frames[0];

    const pxW = 3;
    const pxH = 2;
    const totalCols = Math.max(mode.offsets[mode.offsets.length - 1] + 8 * mode.scaleX, 32);
    const padX = 10;
    const padY = 10;
    const drawW = totalCols * pxW;
    const drawH = height * scaleY * pxH;

    canvas.width = Math.max(240, drawW + padX * 2);
    canvas.height = Math.max(96, drawH + padY * 2);

    ctx.fillStyle = customBgRgb || BGS[bgKey] || "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 1; y < canvas.height; y += 2) {
      ctx.fillRect(0, y, canvas.width, 1);
    }

    const startX = Math.floor((canvas.width - (mode.offsets[mode.offsets.length - 1] + 8 * mode.scaleX) * pxW) / 2);
    const startY = Math.floor((canvas.height - drawH) / 2);

    ctx.fillStyle = customFgRgb || COLORS[fgKey] || "#ececec";
    for (const off of mode.offsets) {
      for (let r = 0; r < height; r++) {
        for (let c = 0; c < 8; c++) {
          const srcC = mirror ? (7 - c) : c;
          if (mat[r] && mat[r][srcC]) {
            ctx.fillRect(
              startX + (off + c * mode.scaleX) * pxW,
              startY + r * scaleY * pxH,
              mode.scaleX * pxW,
              scaleY * pxH
            );
          }
        }
      }
    }

    if (meta) {
      const realW = mode.offsets[mode.offsets.length - 1] + 8 * mode.scaleX;
      const realH = height * scaleY;
      const qLabel = frames.length > 1
        ? ` · Quadro ${(isPlaying ? (previewFrame % frames.length) : activeFrame) + 1}/${frames.length}`
        : "";
      meta.textContent = `${mode.label} · ${realW}×${realH} px (${scaleY === 2 ? "2LK" : "1LK"}${mirror ? " · REFP" : ""})${qLabel}`;
    }
  }

  function renderCode() {
    const modeKey = selMode ? selMode.value : "X1";
    const fgKey = selColor ? selColor.value : "WHITE";
    const colorExpr = customFgHex ? `"${customFgHex}"` : `Color.${fgKey}`;
    const speedEvery = selSpeed ? parseInt(selSpeed.value, 10) : 8;
    const fmtFrame = (mat, indent) =>
      mat.map(r => indent + '"' + r.map(v => v ? "X" : ".").join("") + '",').join("\n");

    if (frames.length === 1) {
      out.value =
        "MEU_SPRITE = [\n" + fmtFrame(frames[0], "    ") + "\n]\n\n" +
        `# Uso: Actor(sprite=MEU_SPRITE, color=${colorExpr}, size=Size.${modeKey})`;
    } else {
      const blocks = frames.map((mat, i) =>
        `    # Quadro ${i + 1}\n    [\n${fmtFrame(mat, "        ")}\n    ],`
      ).join("\n");
      out.value =
        "MEU_SPRITE_FRAMES = [\n" + blocks + "\n]\n\n" +
        `# Uso: Actor(sprite=MEU_SPRITE_FRAMES[0], frames=MEU_SPRITE_FRAMES, anim_speed=${speedEvery}, color=${colorExpr}, size=Size.${modeKey})`;
    }
  }

  function renderAll() {
    renderFramesBar();
    renderPreview();
    renderCode();
  }

  function rebuildGrid() {
    grid.innerHTML = "";
    const cur = getCurState();
    const prevMat = (chkOnion && chkOnion.checked && frames.length > 1)
      ? frames[(activeFrame - 1 + frames.length) % frames.length]
      : null;
    const fgKey = selColor ? selColor.value : "WHITE";
    const activeColor = customFgRgb || COLORS[fgKey] || "var(--accent)";

    for (let r = 0; r < height; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = document.createElement("div");
        const isOn = !!(cur[r] && cur[r][c]);
        const isOnion = !isOn && !!(prevMat && prevMat[r] && prevMat[r][c]);
        cell.className = "px-cell" + (isOn ? " on" : "") + (isOnion ? " onion" : "");
        if (isOn) cell.style.background = activeColor;
        const apply = (val) => {
          cur[r][c] = val;
          cell.classList.toggle("on", val);
          cell.classList.toggle("onion", !val && !!(prevMat && prevMat[r] && prevMat[r][c]));
          cell.style.background = val ? (customFgRgb || COLORS[selColor ? selColor.value : "WHITE"] || "var(--accent)") : "";
          renderPreview();
          renderCode();
        };
        cell.addEventListener("mousedown", (e) => {
          e.preventDefault();
          painting = true;
          paintVal = !cur[r][c];
          apply(paintVal);
        });
        cell.addEventListener("mouseenter", () => {
          if (painting) apply(paintVal);
        });
        grid.appendChild(cell);
      }
    }
  }

  function stopPlayback() {
    isPlaying = false;
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    if (btnPlay) btnPlay.textContent = "▶ Play";
    previewFrame = activeFrame;
    renderPreview();
  }

  function startPlayback() {
    if (frames.length < 2) {
      setStatus("Adicione pelo menos 2 quadros para animar.", false);
      return;
    }
    if (playTimer) clearInterval(playTimer);
    isPlaying = true;
    if (btnPlay) btnPlay.textContent = "⏸ Pause";
    const every = selSpeed ? parseInt(selSpeed.value, 10) : 8;
    const ms = Math.max(33, Math.round((every / 60) * 1000));
    playTimer = setInterval(() => {
      previewFrame = (previewFrame + 1) % frames.length;
      renderPreview();
    }, ms);
  }

  window.toggleStudioPlay = () => {
    if (isPlaying) stopPlayback(); else startPlayback();
  };

  window.addStudioFrame = (duplicate = false) => {
    const newMat = duplicate
      ? getCurState().map(r => r.slice())
      : Array.from({ length: height }, () => new Array(8).fill(false));
    frames.splice(activeFrame + 1, 0, newMat);
    activeFrame += 1;
    previewFrame = activeFrame;
    rebuildGrid();
    renderAll();
    setStatus(duplicate ? `Quadro ${activeFrame + 1} duplicado.` : `Quadro ${activeFrame + 1} criado.`);
  };

  window.deleteStudioFrame = () => {
    if (frames.length <= 1) {
      setStatus("Mantenha pelo menos 1 quadro.", false);
      return;
    }
    frames.splice(activeFrame, 1);
    activeFrame = Math.min(activeFrame, frames.length - 1);
    previewFrame = activeFrame;
    if (frames.length < 2 && isPlaying) stopPlayback();
    rebuildGrid();
    renderAll();
    setStatus(`Quadro removido (${frames.length} restante(s)).`);
  };

  window.clearSpriteStudio = () => {
    const cur = getCurState();
    for (let r = 0; r < height; r++) for (let c = 0; c < 8; c++) cur[r][c] = false;
    rebuildGrid();
    renderAll();
  };

  window.flipSpriteStudio = () => {
    frames[activeFrame] = getCurState().map(row => row.slice().reverse());
    rebuildGrid();
    renderAll();
  };

  window.shiftSpriteStudio = (dr, dc) => {
    const cur = getCurState();
    const next = Array.from({ length: height }, () => new Array(8).fill(false));
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < 8; c++) {
        const nr = (r + dr + height) % height;
        const nc = (c + dc + 8) % 8;
        next[nr][nc] = cur[r][c];
      }
    }
    frames[activeFrame] = next;
    rebuildGrid();
    renderAll();
  };

  window.copyStudioCode = (btn) => {
    navigator.clipboard.writeText(out.value).then(() => {
      const old = btn.innerText;
      btn.innerText = "Copiado!";
      setTimeout(() => btn.innerText = old, 1400);
    });
  };

  window.importStudioCode = () => {
    const raw = out.value || "";
    const rowRe = /["']([.X#10_\s]{1,8})["']/g;
    // Detecta listas aninhadas [[...], [...]] vs lista única [...]
    const nestedBlocks = [];
    const innerListRe = /\[([^\[\]]*)\]/g;
    let m;
    while ((m = innerListRe.exec(raw)) !== null) {
      const rows = [];
      let rm;
      rowRe.lastIndex = 0;
      while ((rm = rowRe.exec(m[1])) !== null) {
        const clean = rm[1].replace(/\s+/g, "");
        if (clean.length > 0) rows.push(clean);
      }
      if (rows.length > 0) nestedBlocks.push(rows);
    }

    if (nestedBlocks.length === 0) {
      setStatus("Nenhuma linha de sprite encontrada (use strings com '.' e 'X').", false);
      return;
    }

    const maxH = Math.max(1, Math.min(48, Math.max(...nestedBlocks.map(b => b.length))));
    const parsedFrames = nestedBlocks.map(rows => {
      const mat = [];
      for (let r = 0; r < maxH; r++) {
        const line = (rows[r] || "").padEnd(8, ".").slice(0, 8);
        mat.push(line.split("").map(ch => ch === "X" || ch === "x" || ch === "#" || ch === "1"));
      }
      return mat;
    });

    stopPlayback();
    height = maxH;
    if (inpHeight) inpHeight.value = String(maxH);
    frames = parsedFrames;
    activeFrame = 0;
    previewFrame = 0;
    rebuildGrid();
    renderAll();
    setStatus(`Importado com sucesso: ${frames.length} quadro(s) de 8×${height} px!`);
  };

  let customFgHex = null;
  let customFgRgb = null;
  let customBgRgb = null;

  window.setStudioCustomColor = (target, hexCode, rgb) => {
    if (target === "fg") {
      customFgHex = hexCode;
      customFgRgb = rgb;
      rebuildGrid();
      renderAll();
      setStatus(`Cor do sprite alterada para "${hexCode}" (paleta TIA).`);
    } else {
      customBgRgb = rgb;
      renderPreview();
      setStatus(`Cor de fundo alterada para "${hexCode}" (paleta TIA).`);
    }
  };

  window.pickTiaColor = (hexCode, rgb, el) => {
    const modeSel = document.getElementById("tia-click-mode");
    const action = modeSel ? modeSel.value : "copy";
    const feedback = document.getElementById("tia-palette-status");
    if (action === "fg") {
      window.setStudioCustomColor("fg", hexCode, rgb);
      if (feedback) feedback.textContent = `🎨 Aplicado "${hexCode}" na cor do sprite no Estúdio acima!`;
    } else if (action === "bg") {
      window.setStudioCustomColor("bg", hexCode, rgb);
      if (feedback) feedback.textContent = `🌌 Aplicado "${hexCode}" no fundo do Estúdio acima!`;
    } else {
      navigator.clipboard.writeText(`"${hexCode}"`).then(() => {
        const old = el.style.borderColor;
        el.style.borderColor = "#58d68d";
        setTimeout(() => el.style.borderColor = old, 700);
      });
      if (feedback) feedback.textContent = `📋 Copiado "${hexCode}" (${rgb}) para a área de transferência!`;
    }
  };

  if (inpHeight) inpHeight.addEventListener("change", () => resizeAllFrames(inpHeight.value));
  if (selMode) selMode.addEventListener("change", renderAll);
  if (selKernel) selKernel.addEventListener("change", renderAll);
  if (selColor) selColor.addEventListener("change", () => { customFgHex = null; customFgRgb = null; rebuildGrid(); renderAll(); });
  if (selBg) selBg.addEventListener("change", () => { customBgRgb = null; renderAll(); });
  if (chkMirror) chkMirror.addEventListener("change", renderAll);
  if (chkOnion) chkOnion.addEventListener("change", rebuildGrid);
  if (selSpeed) selSpeed.addEventListener("change", () => {
    renderCode();
    if (isPlaying) startPlayback();
  });

  rebuildGrid();
  renderAll();
}

document.addEventListener("DOMContentLoaded", () => {
  initSearch();
  initSpriteStudio();
  initAudioStudio();
});

function initAudioStudio() {
  const root = document.getElementById("audio-studio");
  if (!root) return;

  let audioCtx = null;
  let activeNodes = [];
  let musicLoopTimer = null;

  function ensureCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function stopAllAudio() {
    if (musicLoopTimer) { clearTimeout(musicLoopTimer); musicLoopTimer = null; }
    activeNodes.forEach(n => { try { n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} });
    activeNodes = [];
  }

  // Sintetiza um evento TIA (AUDC, AUDF, AUDV) no instante startTime por durSec segundos
  function scheduleTiaTone(ctx, audc, audf, audv, startTime, durSec) {
    if (audv <= 0 || audc === 0 || audc === 11 || durSec <= 0) return;
    const gain = ctx.createGain();
    const vol = Math.min(1, (audv / 15) * 0.22);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.setValueAtTime(vol, startTime + Math.max(0.005, durSec - 0.004));
    gain.gain.linearRampToValueAtTime(0.0001, startTime + durSec);
    gain.connect(ctx.destination);

    // Ruído branco / explosão (AUDC 8, 9, 15, 7)
    if (audc === 8 || audc === 9 || audc === 7 || audc === 15) {
      const sampleRate = ctx.sampleRate;
      const len = Math.max(256, Math.floor(sampleRate * durSec));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      const step = Math.max(1, Math.floor((audf + 1) * (audc === 8 ? 2.5 : 4.5)));
      let held = 0;
      for (let i = 0; i < len; i++) {
        if (i % step === 0) held = Math.random() * 2 - 1;
        data[i] = held;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gain);
      src.start(startTime);
      src.stop(startTime + durSec);
      activeNodes.push(src);
      return;
    }

    // Tons periódicos TIA (31.4 kHz / divisor)
    const osc = ctx.createOscillator();
    let baseClk = 31400;
    if (audc === 4 || audc === 5) {
      osc.type = "square";
      baseClk = 15700;
    } else if (audc === 12 || audc === 13) {
      osc.type = "square";
      baseClk = 5233;
    } else if (audc === 6 || audc === 10 || audc === 14) {
      osc.type = "sawtooth";
      baseClk = 1013;
    } else if (audc === 1 || audc === 2 || audc === 3) {
      osc.type = "sawtooth";
      baseClk = 2093;
    } else {
      osc.type = "square";
      baseClk = 5233;
    }
    const freq = Math.max(35, Math.min(8000, baseClk / (audf + 1)));
    osc.frequency.setValueAtTime(freq, startTime);
    osc.connect(gain);
    osc.start(startTime);
    osc.stop(startTime + durSec);
    activeNodes.push(osc);
  }

  // --- Abas ---
  window.switchAudioTab = (tab) => {
    stopAllAudio();
    document.getElementById("audio-pane-sfx").style.display = tab === "sfx" ? "block" : "none";
    document.getElementById("audio-pane-music").style.display = tab === "music" ? "block" : "none";
    document.getElementById("tab-btn-sfx").classList.toggle("active", tab === "sfx");
    document.getElementById("tab-btn-music").classList.toggle("active", tab === "music");
  };

  // --- ABA 1: SFX (SoundClip / AudioEvent) ---
  const AUDC_OPTS = [
    [4, "4 — Puro Agudo (Square)"],
    [12, "12 — Puro Médio (Square ÷3)"],
    [1, "1 — Laser / Buzz (Poly4)"],
    [6, "6 — Grave / Baixo (Div31)"],
    [8, "8 — Ruído / Explosão (Poly9)"],
    [7, "7 — Motor / Áspero"],
    [15, "15 — Explosão Grave"],
    [0, "0 — Silêncio"],
  ];
  const SFX_PRESETS = {
    laser:     [{c:4,f:6,v:12,d:2},{c:4,f:10,v:11,d:2},{c:4,f:15,v:9,d:2},{c:4,f:22,v:6,d:3}],
    explosion: [{c:8,f:4,v:15,d:3},{c:8,f:10,v:13,d:4},{c:8,f:18,v:10,d:5},{c:8,f:26,v:6,d:6},{c:8,f:30,v:3,d:5}],
    coin:      [{c:4,f:15,v:11,d:3},{c:4,f:11,v:12,d:6}],
    jump:      [{c:12,f:22,v:10,d:2},{c:12,f:17,v:10,d:2},{c:12,f:13,v:9,d:2},{c:12,f:10,v:7,d:3}],
    hit:       [{c:8,f:14,v:14,d:2},{c:6,f:18,v:12,d:3},{c:8,f:24,v:7,d:4}],
    alert:     [{c:4,f:14,v:10,d:4},{c:0,f:0,v:0,d:3},{c:4,f:14,v:10,d:4}],
  };

  let sfxSteps = SFX_PRESETS.laser.map(s => ({ ...s }));
  const sfxBody = document.getElementById("sfx-steps-body");
  const sfxOut = document.getElementById("sfx-code");
  const sfxName = document.getElementById("sfx-name");
  const sfxPrio = document.getElementById("sfx-prio");
  const sfxChan = document.getElementById("sfx-chan");
  const sfxStatus = document.getElementById("sfx-status");

  function renderSfxCode() {
    const nm = (sfxName ? sfxName.value.trim() : "meu_som") || "meu_som";
    const pr = sfxPrio ? parseInt(sfxPrio.value, 10) : 4;
    const ch = sfxChan ? parseInt(sfxChan.value, 10) : 0;
    const evs = sfxSteps.map(s => `        AudioEvent(${s.c}, ${s.f}, ${s.v}, ${s.d}),`).join("\n");
    sfxOut.value =
      `from modules.components.audio import AudioEvent, SoundClip\n\n` +
      `${nm.toUpperCase()}_SFX = SoundClip(\n` +
      `    events=(\n${evs}\n    ),\n` +
      `    priority=${pr},\n` +
      `    channel=${ch},\n` +
      `)\n\n` +
      `# Registrar na API Fácil:\n` +
      `# game.sound.register("${nm}", ${nm.toUpperCase()}_SFX)\n` +
      `# game.sound.play("${nm}")`;
  }

  function renderSfxTable() {
    if (!sfxBody) return;
    sfxBody.innerHTML = "";
    sfxSteps.forEach((st, idx) => {
      const tr = document.createElement("tr");
      const opts = AUDC_OPTS.map(([v, lbl]) =>
        `<option value="${v}" ${st.c === v ? "selected" : ""}>${lbl}</option>`
      ).join("");
      tr.innerHTML =
        `<td>${idx + 1}</td>` +
        `<td><select data-k="c">${opts}</select></td>` +
        `<td><input type="number" min="0" max="31" value="${st.f}" data-k="f" style="width:54px"></td>` +
        `<td><input type="number" min="0" max="15" value="${st.v}" data-k="v" style="width:54px"></td>` +
        `<td><input type="number" min="1" max="31" value="${st.d}" data-k="d" style="width:54px"></td>` +
        `<td><button type="button" class="copy-btn" data-del="${idx}">✕</button></td>`;
      tr.querySelectorAll("select, input").forEach(el => {
        el.addEventListener("change", () => {
          const k = el.getAttribute("data-k");
          const maxV = k === "f" || k === "d" ? 31 : 15;
          const minV = k === "d" ? 1 : 0;
          st[k] = Math.max(minV, Math.min(maxV, parseInt(el.value, 10) || 0));
          el.value = String(st[k]);
          renderSfxCode();
        });
      });
      tr.querySelector("[data-del]").addEventListener("click", () => {
        if (sfxSteps.length <= 1) return;
        sfxSteps.splice(idx, 1);
        renderSfxTable();
        renderSfxCode();
      });
      sfxBody.appendChild(tr);
    });
  }

  window.loadSfxPreset = (key) => {
    if (!SFX_PRESETS[key]) return;
    sfxSteps = SFX_PRESETS[key].map(s => ({ ...s }));
    if (sfxName) sfxName.value = key;
    renderSfxTable();
    renderSfxCode();
    window.playSfxStudio();
  };
  window.addSfxStep = () => {
    const last = sfxSteps[sfxSteps.length - 1] || { c: 4, f: 12, v: 10, d: 3 };
    sfxSteps.push({ ...last });
    renderSfxTable();
    renderSfxCode();
  };
  window.playSfxStudio = () => {
    stopAllAudio();
    const ctx = ensureCtx();
    let t = ctx.currentTime + 0.02;
    sfxSteps.forEach(s => {
      const dur = s.d / 60;
      scheduleTiaTone(ctx, s.c, s.f, s.v, t, dur);
      t += dur;
    });
  };
  window.stopAudioStudio = stopAllAudio;
  window.copyAudioText = (id, btn) => {
    const el = document.getElementById(id);
    if (!el) return;
    navigator.clipboard.writeText(el.value).then(() => {
      const old = btn.innerText;
      btn.innerText = "Copiado!";
      setTimeout(() => btn.innerText = old, 1400);
    });
  };
  window.importSfxCode = () => {
    const raw = sfxOut.value || "";
    const re = /AudioEvent\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+))?\s*\)/g;
    const parsed = [];
    let m;
    while ((m = re.exec(raw)) !== null) {
      parsed.push({
        c: Math.min(15, parseInt(m[1], 10)),
        f: Math.min(31, parseInt(m[2], 10)),
        v: Math.min(15, parseInt(m[3], 10)),
        d: Math.max(1, Math.min(31, parseInt(m[4] || "1", 10))),
      });
    }
    if (!parsed.length) {
      if (sfxStatus) { sfxStatus.textContent = "Nenhum AudioEvent(c, f, v, d) encontrado."; sfxStatus.style.color = "#f07178"; }
      return;
    }
    sfxSteps = parsed;
    renderSfxTable();
    renderSfxCode();
    if (sfxStatus) { sfxStatus.textContent = `Importado ${parsed.length} passo(s)!`; sfxStatus.style.color = "#58d68d"; }
  };

  if (sfxName) sfxName.addEventListener("input", renderSfxCode);
  if (sfxPrio) sfxPrio.addEventListener("change", renderSfxCode);
  if (sfxChan) sfxChan.addEventListener("change", renderSfxCode);
  renderSfxTable();
  renderSfxCode();

  // --- ABA 2: PIANO ROLL MIDI (MusicTrack.from_notes — 2 Canais TIA) ---
  const NOTE_SEMITONES = { C:0, "C#":1, DB:1, D:2, "D#":3, EB:3, E:4, F:5, "F#":6, GB:6, G:7, "G#":8, AB:8, A:9, "A#":10, BB:10, B:11 };
  const PR_NOTES = [
    "A5","G#5","G5","F#5","F5","E5","D#5","D5","C#5","C5",
    "B4","A#4","A4","G#4","G4","F#4","F4","E4","D#4","D4","C#4","C4",
    "B3","A#3","A3","G#3","G3","F#3","F3","E3","D#3","D3","C#3","C3",
    "B2","A#2","A2","G#2","G2","F#2","F2","E2","D#2","D2","C#2","C2","B1","K","S","H"
  ];
  const DRUM_SET = new Set(["K", "S", "H"]);

  const MUSIC_PRESETS = {
    elo_london: {
      steps: 643,
      tempo: 7,
      melVol: 13,
      bassVol: 10,
      melody: "R:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 R:18 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 R:1 A5:1 R:2 A5:1 R:2 A5:1 R:2 A5:1 R:2 A5:1 R:2 A5:1 R:22 C#5:1 R:1 C5:1 R:5 C#5:1 R:1 B4:1 A4:1 F#4:1 R:9 A4:1 F#4:1 E4:1 E4:1 R:2 C#4:1 R:9 C#4:1 R:1 E4:1 R:1 F#4:1 R:1 F#4:1 E4:1 F#4:1 R:15 F#4:1 R:1 F#4:1 E4:1 F#4:1 R:1 F#4:1 R:1 F#4:1 R:1 F#4:1 R:1 E4:1 R:29 F#4:1 R:1 F#4:1 R:1 E4:1 E4:1 R:1 C#4:1 E4:1 R:5 C#4:1 R:1 E4:1 R:1 F#4:1 R:2 E4:1 R:2 C#4:1 E4:1 R:2 C#4:1 R:3 C#4:1 R:1 F#4:1 R:5 C#5:1 R:1 C5:1 R:5 C#5:1 R:1 B4:1 A4:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 E4:1 R:1 F#4:1 R:1 F#4:1 R:15 F#4:1 F#4:1 F#4:1 R:1 F#4:1 R:1 F#4:1 R:1 F#4:1 R:1 F#4:1 R:1 E4:1 R:1 E4:1 R:1 E4:1 R:1 C#4:1 R:1 C#4:1 R:1 C#4:1 R:21 F#4:1 R:1 E4:1 R:1 E4:1 C#4:1 R:1 E4:1 R:4 C#4:1 R:1 E4:1 R:1 F#4:1 R:1 E4:1 E4:1 R:1 C#4:1 E4:1 R:7 C#4:1 R:1 F#4:1 E4:1 R:1 E4:1 R:1 C#4:1 F#4:1 R:1 E4:1 R:1 C#4:1 R:1 B3:1 R:1 A4:1 R:1 E5:1 E4:1 C#5:1 E4:1 R:1 F#4:1 R:6 B4:1 A4:1 F#4:1 R:1 E5:1 R:7 E4:1 R:1 F#4:1 R:1 F#5:1 R:1 A4:1 F#4:1 R:2 F#4:1 R:13 E5:1 R:7 E4:2 F#4:2 F#5:1 R:1 A4:1 F#4:1 R:1 A4:1 F#4:1 R:2 F#4:1 R:2 F#4:1 G2:1 R:1 A4:1 F#4:1 R:1 A4:1 F#4:1 E5:1 R:7 E4:1 R:1 F#4:1 R:1 F#5:1 R:1 A4:1 F#4:1 R:2 F#4:1 R:13 E5:1 R:1 C#4:1 C#4:2 R:1 C#4:1 C#4:1 E4:1 R:1 F#4:1 C#4:1 F#5:1 R:1 A4:1 C#4:2 A4:1 F#4:1 R:2 F#4:1 C#4:1 C#4:1 F#4:1 D3:1 D4:1 D4:1 E4:1 R:1 E4:1 E4:1 G#5:1 R:1 C#5:2 C#5:1 R:1 C#5:2 C#5:2 R:2 A5:1 R:1 F#5:1 R:3 C#5:2 R:2 A4:2 R:2 B4:1 R:3 E4:2 G#5:1 R:1 C#5:2 C#5:1 R:1 C#5:2 C#5:2 R:2 A5:1 R:1 F#5:1 R:17 G#5:1 R:1 C#4:1 C#4:2 C#5:1 C#4:1 C#4:2 C#5:1 C#4:1 C#4:1 A5:1 R:1 F#5:1 C#4:2 R:2 C#5:1 R:2 C#4:1 C#4:2 R:1 D4:1 D4:2 D5:1 B4:1 E4:2 R:17 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 F#4:1 E4:1 C#4:1 E4:1 R:3",
      bass:   "R:48 E5:1 R:2 E5:1 R:2 E5:1 R:2 E5:1 R:2 E5:1 R:2 E5:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 C#2:1 R:2 C#2:1 E2:1 R:1 G#2:1 R:1 B2:1 R:1 G#2:1 R:1 B2:1 R:1 C#3:1 R:1 C#2:1 R:2 C#2:1 E2:1 R:1 G#2:1 R:1 B2:1 R:1 G#2:1 R:1 B2:1 R:1 C#3:1 R:1 B2:1 R:2 B2:1 D3:1 R:1 F#3:1 R:1 A3:1 R:1 F#3:1 R:1 A3:1 R:1 B3:1 R:1 C#3:1 R:2 C#3:1 E3:1 R:1 G#3:1 R:1 B3:1 R:1 G#3:1 R:1 B3:1 R:3 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:15 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 F#2:1 R:2 F#2:1 A2:1 R:1 C#3:1 R:1 E3:1 R:1 C#3:1 R:1 E3:1 R:1 F#3:1 R:1 C#2:1 R:2 C#2:1 E2:1 R:1 G#2:1 R:1 B2:1 R:1 G#2:1 R:1 B2:1 R:1 C#3:1 R:1 C#2:1 R:2 C#2:1 E2:1 R:1 G#2:1 R:1 B2:1 R:1 G#2:1 R:1 B2:1 R:1 C#3:1 R:1 B2:1 R:2 B2:1 D3:1 R:1 F#3:1 R:1 A3:1 R:1 F#3:1 R:1 A3:1 R:1 B3:1 R:1 C#3:1 R:2 C#3:1 E3:1 R:1 G#3:1 R:1 B3:1 R:1 G#3:1 R:1 B3:1 R:3 D3:1 R:1 D3:1 R:1 D3:1 R:1 D3:1 R:1 D3:1 R:1 D3:1 R:1 D3:1 R:1 D3:1 R:1 E3:1 R:1 E3:1 R:1 E3:1 R:1 E3:1 B3:1 E3:1 R:1 E3:1 R:1 E3:1 R:1 E3:1 R:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 D2:2 D3:1 D3:1 D2:2 D3:1 D3:1 G2:2 G3:1 G3:1 G#2:2 G#3:1 G#3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 D2:2 D3:1 D3:1 D2:2 D3:1 D3:2 R:1 G3:1 G3:1 G#2:2 G#3:1 G#3:1 A2:2 A3:1 A3:1 A2:1 R:1 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 D2:2 D3:1 D3:1 F#2:2 F#3:1 F#3:1 E2:2 E3:1 E3:1 D2:2 D3:1 D3:1 C#3:2 R:2 C#3:2 R:2 C#3:2 C#4:1 R:1 C#3:2 C#4:1 R:1 B2:2 B3:1 B3:1 C#3:2 R:6 E3:2 R:2 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 D2:2 D3:1 D3:1 D2:2 D3:1 D3:1 G2:2 G3:1 G3:1 G#2:2 G#3:1 G#3:1 A2:2 A3:1 A3:1 A2:1 R:1 A3:1 A3:1 A2:2 A3:1 A3:1 A2:2 A3:1 A3:1 D2:2 D3:1 D3:1 F#2:2 F#3:1 F#3:1 E2:2 E3:1 E3:1 D2:2 D3:1 D3:1 C#3:2 R:2 C#3:2 R:2 C#3:2 R:2 C#3:2 C#4:1 R:1 B2:2 B3:1 B3:1 C#3:2 R:2 D3:2 R:2 E3:2 E4:1 R:1 F#2:2 R:1 F#2:1 A2:2 C#3:2 E3:2 C#3:2 E3:2 F#3:2 F#2:2 R:17",
    },
    pressure: {
      steps: 64,
      tempo: 6,
      melVol: 13,
      bassVol: 8,
      melody: "A4:1 R:1 A4:1 R:1 C#5:2 A4:1 R:1 D5:2 C#5:2 A4:1 R:1 A4:1 R:1 D5:2 A5:2 G#5:2 A5:2 E5:1 R:1 A5:2 G#5:2 A5:1 R:1 A5:2 G#5:1 F#5:1 E5:2 A5:2 R:2 D5:1 R:1 E5:1 R:3 D5:1 R:1 D5:1 C#5:1 B4:1 R:1 E5:2 R:2 E4:1 R:1 A4:3 R:1",
      bass:   "A3:3 R:1 A3:1 R:1 A3:1 R:9 D4:3 R:1 D4:3 R:1 E4:3 R:1 E3:3 R:1 D4:6 C#4:2 R:8 E3:6 A3:2 R:8",
    },
    fanfarra: {
      steps: 16,
      tempo: 6,
      melVol: 9,
      bassVol: 7,
      melody: "C4:2 E4:2 G4:2 C5:4 G4:2 C5:4",
      bass:   "C3:2 K:2 G2:2 C3:4 K:2 C3:4",
    },
    acao: {
      steps: 16,
      tempo: 5,
      melVol: 9,
      bassVol: 7,
      melody: "E4:2 G4:2 A4:2 B4:2 A4:2 G4:2 E4:2 R:2",
      bass:   "E2:2 H:2 E2:2 S:2 G2:2 H:2 A2:2 K:2",
    },
    vitoria: {
      steps: 16,
      tempo: 6,
      melVol: 9,
      bassVol: 7,
      melody: "G4:2 A4:2 B4:2 D5:4 B4:2 D5:4",
      bass:   "G2:2 D3:2 G2:2 D3:4 G2:2 G2:4",
    },
  };

  const prKeysEl = document.getElementById("pr-keys");
  const prRulerEl = document.getElementById("pr-ruler");
  const prGridEl = document.getElementById("pr-grid");
  const prScrollEl = document.getElementById("pr-grid-scroll");
  const musTempo = document.getElementById("mus-tempo");
  const musSteps = document.getElementById("mus-steps");
  const musMelVol = document.getElementById("mus-mel-vol");
  const musBassVol = document.getElementById("mus-bass-vol");
  const musTarget = document.getElementById("mus-target");
  const musDur = document.getElementById("mus-dur");
  const musLoop = document.getElementById("mus-loop");
  const musOut = document.getElementById("mus-code");

  // Cada canal guarda array de tamanho numSteps: null ou { note, head: bool, id: number }
  let numSteps = 64;
  let chTracks = [new Array(64).fill(null), new Array(64).fill(null)];
  let noteIdSeq = 1;
  let prPlayhead = -1;
  let prStartStep = 0;
  let prCurrentPlayStep = 0;
  let prDragging = false;
  let prDragRow = -1;
  let prDragStartCol = -1;
  let prDragChan = 0;

  document.addEventListener("mouseup", () => { prDragging = false; });

  function noteToTiaApprox(tok) {
    if (!tok) return { c: 0, f: 0, vMul: 0 };
    const up = tok.toUpperCase();
    if (up === "R" || up === "-") return { c: 0, f: 0, vMul: 0 };
    if (up === "K") return { c: 6, f: 28, vMul: 1.2 };
    if (up === "S") return { c: 8, f: 12, vMul: 1.0 };
    if (up === "H") return { c: 8, f: 2,  vMul: 0.7 };
    const m = /^([A-G][#B]?)(\d)$/.exec(up);
    if (!m) return { c: 0, f: 0, vMul: 0 };
    const semi = NOTE_SEMITONES[m[1]];
    const oct = parseInt(m[2], 10);
    const midi = (oct + 1) * 12 + semi;
    const hz = 440 * Math.pow(2, (midi - 69) / 12);
    // Escolhe matematicamente o par (AUDC, AUDF) com o MENOR erro em cents no TIA!
    const cands = hz >= 158 ? [[4, 15700.0], [12, 5233.3]] : [[1, 2093.3], [6, 1013.0]];
    let bestC = 12, bestF = 15, bestErr = 9999;
    for (const [c, clk] of cands) {
      const f = Math.max(0, Math.min(31, Math.round(clk / hz) - 1));
      const actual = clk / (f + 1);
      const err = Math.abs(1200 * Math.log2(actual / hz));
      if (err < bestErr) { bestErr = err; bestC = c; bestF = f; }
    }
    return { c: bestC, f: bestF, vMul: 1.0 };
  }

  function parseTrackTokens(str) {
    return (str || "").trim().split(/\s+/).filter(Boolean).map(item => {
      const parts = item.split(":");
      return { note: parts[0].toUpperCase(), beats: Math.max(1, parseInt(parts[1] || "1", 10) || 1) };
    });
  }

  function loadStringIntoChannel(chIdx, str) {
    const arr = new Array(numSteps).fill(null);
    let col = 0;
    parseTrackTokens(str).forEach(tk => {
      const id = noteIdSeq++;
      const isNote = tk.note !== "R" && tk.note !== "-" && PR_NOTES.includes(tk.note);
      for (let k = 0; k < tk.beats && col < numSteps; k++, col++) {
        if (isNote) arr[col] = { note: tk.note, head: k === 0, id };
      }
    });
    chTracks[chIdx] = arr;
  }

  function channelToString(chIdx) {
    const arr = chTracks[chIdx];
    const parts = [];
    let i = 0;
    while (i < numSteps) {
      const cur = arr[i];
      if (!cur) {
        let r = 0;
        while (i < numSteps && !arr[i]) { r++; i++; }
        parts.push(`R:${r}`);
      } else {
        const id = cur.id;
        const nm = cur.note;
        let len = 0;
        while (i < numSteps && arr[i] && arr[i].id === id) { len++; i++; }
        parts.push(`${nm}:${len}`);
      }
    }
    return parts.join(" ");
  }

  function playStepChord(col, extraNote = null, extraChan = -1) {
    const ctx = ensureCtx();
    const t0 = ctx.currentTime + 0.01;
    const dur = Math.max(0.12, (parseInt(musTempo ? musTempo.value : "6", 10) * 2) / 60);
    const vols = [
      musMelVol ? parseInt(musMelVol.value, 10) : 9,
      musBassVol ? parseInt(musBassVol.value, 10) : 7,
    ];
    for (let ch = 0; ch < 2; ch++) {
      const n = (ch === extraChan && extraNote) ? extraNote : (chTracks[ch][col] ? chTracks[ch][col].note : null);
      if (n) {
        const info = noteToTiaApprox(n);
        if (info.vMul > 0) scheduleTiaTone(ctx, info.c, info.f, Math.min(15, Math.round(vols[ch] * info.vMul)), t0, dur);
      }
    }
  }

  function eraseNoteSpan(chIdx, col) {
    const cur = chTracks[chIdx][col];
    if (!cur) return;
    const id = cur.id;
    for (let c = 0; c < numSteps; c++) {
      if (chTracks[chIdx][c] && chTracks[chIdx][c].id === id) chTracks[chIdx][c] = null;
    }
  }

  function placeNoteSpan(chIdx, startCol, dur, noteName) {
    const id = noteIdSeq++;
    const endCol = Math.min(numSteps, startCol + dur);
    for (let c = startCol; c < endCol; c++) {
      if (chTracks[chIdx][c]) eraseNoteSpan(chIdx, c);
      chTracks[chIdx][c] = { note: noteName, head: c === startCol, id };
    }
  }

  function renderMusicCode() {
    if (!musOut) return;
    const mel = channelToString(0);
    const bas = channelToString(1);
    const hasBass = chTracks[1].some(Boolean);
    const tmp = musTempo ? parseInt(musTempo.value, 10) : 6;
    const mv = musMelVol ? parseInt(musMelVol.value, 10) : 9;
    const bv = musBassVol ? parseInt(musBassVol.value, 10) : 7;
    const lp = musLoop ? musLoop.checked : true;
    const bassLine = hasBass ? `    bass="${bas}",\n` : "";
    musOut.value =
      `from modules.components.audio import MusicTrack\n\n` +
      `MINHA_MUSICA = MusicTrack.from_notes(\n` +
      `    melody="${mel}",\n` +
      `${bassLine}` +
      `    tempo=${tmp},\n` +
      `    melody_volume=${mv},\n` +
      `    bass_volume=${bv},\n` +
      `    staccato=0,\n` +
      `    loop=${lp ? "True" : "False"},\n` +
      `)\n\n` +
      `# Registrar na API Fácil:\n` +
      `# game.sound.register_music("tema", MINHA_MUSICA)\n` +
      `# game.sound.play_music("tema")`;
  }

  function updateNeedleHighlight() {
    if (prRulerEl) {
      prRulerEl.querySelectorAll(".pr-ruler-cell.needle").forEach(el => el.classList.remove("needle"));
      const activeR = prRulerEl.querySelector(`.pr-ruler-cell[data-c="${prStartStep}"]`);
      if (activeR) activeR.classList.add("needle");
    }
    if (prGridEl) {
      prGridEl.querySelectorAll(".pr-cell.needle-col").forEach(el => el.classList.remove("needle-col"));
      prGridEl.querySelectorAll(`.pr-cell[data-c="${prStartStep}"]`).forEach(el => el.classList.add("needle-col"));
    }
  }

  window.resetPianoNeedle = () => {
    prStartStep = 0;
    prCurrentPlayStep = 0;
    updateNeedleHighlight();
    if (prScrollEl) prScrollEl.scrollLeft = 0;
  };

  function renderPianoRoll() {
    if (!prKeysEl || !prGridEl) return;
    prKeysEl.innerHTML = "<div class='pr-keys-head'>Nota</div>";
    PR_NOTES.forEach(note => {
      const k = document.createElement("div");
      const isSharp = note.includes("#");
      const isDrum = DRUM_SET.has(note);
      k.className = "pr-key" + (isSharp ? " sharp" : "") + (isDrum ? " drum" : "");
      const lbl = note === "K" ? "K Bumbo" : note === "S" ? "S Caixa" : note === "H" ? "H Chimb" : note;
      k.textContent = lbl;
      k.addEventListener("click", () => {
        const ctx = ensureCtx();
        const info = noteToTiaApprox(note);
        if (info.vMul > 0) scheduleTiaTone(ctx, info.c, info.f, 10, ctx.currentTime + 0.01, 0.18);
      });
      prKeysEl.appendChild(k);
    });

    if (prRulerEl) {
      prRulerEl.style.gridTemplateColumns = `repeat(${numSteps}, 24px)`;
      prRulerEl.innerHTML = "";
      for (let c = 0; c < numSteps; c++) {
        const rc = document.createElement("div");
        rc.className = "pr-ruler-cell" + (c % 4 === 0 ? " beat-start" : "") + (c === prStartStep ? " needle" : "");
        rc.dataset.c = c;
        rc.textContent = (c % 4 === 0) ? String(c + 1) : "·";
        rc.title = `Posicionar agulha no passo ${c + 1} (compasso ${Math.floor(c / 16) + 1})`;
        rc.addEventListener("click", () => {
          prStartStep = c;
          prCurrentPlayStep = c;
          updateNeedleHighlight();
        });
        prRulerEl.appendChild(rc);
      }
    }

    prGridEl.style.gridTemplateColumns = `repeat(${numSteps}, 24px)`;
    prGridEl.innerHTML = "";
    for (let r = 0; r < PR_NOTES.length; r++) {
      const note = PR_NOTES[r];
      const isSharp = note.includes("#");
      for (let c = 0; c < numSteps; c++) {
        const cell = document.createElement("div");
        const n0 = chTracks[0][c] && chTracks[0][c].note === note ? chTracks[0][c] : null;
        const n1 = chTracks[1][c] && chTracks[1][c].note === note ? chTracks[1][c] : null;
        let cls = "pr-cell";
        if (c % 4 === 0) cls += " beat-start";
        if (isSharp) cls += " sharp-row";
        if (n0 && n1) cls += " both";
        else if (n0) cls += " ch0" + (n0.head ? "" : " cont");
        else if (n1) cls += " ch1" + (n1.head ? "" : " cont");
        if (c === prStartStep) cls += " needle-col";
        if (c === prPlayhead) cls += " playhead";
        cell.className = cls;
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.title = `${note} · Passo ${c + 1}`;

        cell.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const ch = (musTarget && musTarget.value === "bass") ? 1 : 0;
          const existing = chTracks[ch][c];
          if (existing && existing.note === note) {
            eraseNoteSpan(ch, c);
            renderPianoRoll();
            renderMusicCode();
            return;
          }
          const dur = musDur ? parseInt(musDur.value, 10) : 2;
          placeNoteSpan(ch, c, dur, note);
          prDragging = true;
          prDragRow = r;
          prDragStartCol = c;
          prDragChan = ch;
          // Toca a nota clicada JUNTO com a nota do outro canal neste mesmo passo!
          playStepChord(c, note, ch);
          renderPianoRoll();
          renderMusicCode();
        });

        cell.addEventListener("mouseenter", () => {
          if (!prDragging || r !== prDragRow || c < prDragStartCol) return;
          const newDur = c - prDragStartCol + 1;
          placeNoteSpan(prDragChan, prDragStartCol, newDur, note);
          renderPianoRoll();
          renderMusicCode();
        });

        prGridEl.appendChild(cell);
      }
    }
  }

  if (prScrollEl && prKeysEl) {
    prScrollEl.addEventListener("scroll", () => {
      prKeysEl.scrollTop = prScrollEl.scrollTop;
    });
  }

  window.clearPianoRoll = (mode = "all") => {
    stopAllAudio();
    prPlayhead = -1;
    if (mode === "all" || mode === "ch0") chTracks[0] = new Array(numSteps).fill(null);
    if (mode === "all" || mode === "ch1") chTracks[1] = new Array(numSteps).fill(null);
    renderPianoRoll();
    renderMusicCode();
  };

  window.resizePianoRoll = (n) => {
    stopAllAudio();
    const nextN = Math.max(8, Math.min(700, parseInt(n, 10) || 64));
    chTracks = chTracks.map(arr => {
      const outArr = new Array(nextN).fill(null);
      for (let i = 0; i < Math.min(arr.length, nextN); i++) outArr[i] = arr[i];
      return outArr;
    });
    numSteps = nextN;
    if (musSteps) musSteps.value = String(nextN);
    prPlayhead = -1;
    renderPianoRoll();
    renderMusicCode();
  };

  window.loadMusicPreset = (key) => {
    const p = MUSIC_PRESETS[key];
    if (!p) return;
    stopAllAudio();
    numSteps = p.steps || 32;
    if (musSteps) musSteps.value = String(numSteps);
    if (musTempo) musTempo.value = String(p.tempo);
    if (musMelVol && p.melVol != null) musMelVol.value = String(p.melVol);
    if (musBassVol && p.bassVol != null) musBassVol.value = String(p.bassVol);
    loadStringIntoChannel(0, p.melody);
    loadStringIntoChannel(1, p.bass);
    prPlayhead = -1;
    prStartStep = 0;
    prCurrentPlayStep = 0;
    renderPianoRoll();
    renderMusicCode();
    // Centraliza scroll vertical perto de A4 e volta para o início
    if (prScrollEl) { prScrollEl.scrollLeft = 0; prScrollEl.scrollTop = 160; }
    window.playMusicStudio();
  };

  let prTickTimer = null;
  const origStopAll = stopAllAudio;
  stopAllAudio = () => {
    if (prTickTimer) { clearInterval(prTickTimer); prTickTimer = null; }
    prPlayhead = -1;
    origStopAll();
    if (prGridEl) prGridEl.querySelectorAll(".pr-cell.playhead").forEach(el => el.classList.remove("playhead"));
  };
  window.stopAudioStudio = stopAllAudio;

  window.playMusicStudio = () => {
    stopAllAudio();
    const ctx = ensureCtx();
    const tempo = musTempo ? parseInt(musTempo.value, 10) : 6;
    const stepMs = (tempo / 60) * 1000;
    const mv = musMelVol ? parseInt(musMelVol.value, 10) : 9;
    const bv = musBassVol ? parseInt(musBassVol.value, 10) : 7;
    const lp = !!(musLoop && musLoop.checked);

    prCurrentPlayStep = Math.max(0, Math.min(numSteps - 1, prStartStep));
    function tick() {
      if (prCurrentPlayStep >= numSteps) {
        if (lp) prCurrentPlayStep = 0;
        else { stopAllAudio(); return; }
      }
      const step = prCurrentPlayStep;
      prPlayhead = step;
      if (prGridEl) {
        prGridEl.querySelectorAll(".pr-cell.playhead").forEach(el => el.classList.remove("playhead"));
        prGridEl.querySelectorAll(`.pr-cell[data-c="${step}"]`).forEach(el => el.classList.add("playhead"));
      }
      if (prScrollEl) {
        const px = step * 24;
        if (px < prScrollEl.scrollLeft || px > prScrollEl.scrollLeft + prScrollEl.clientWidth - 72) {
          prScrollEl.scrollLeft = Math.max(0, px - 48);
        }
      }
      const t0 = ctx.currentTime + 0.01;
      [0, 1].forEach(ch => {
        const cur = chTracks[ch][step];
        if (cur && cur.head) {
          let len = 1;
          while (step + len < numSteps && chTracks[ch][step + len] && chTracks[ch][step + len].id === cur.id) len++;
          const info = noteToTiaApprox(cur.note);
          const vol = ch === 0 ? mv : bv;
          const durSec = Math.max(0.02, (len * tempo) / 60 - 0.008);
          if (info.vMul > 0) scheduleTiaTone(ctx, info.c, info.f, Math.min(15, Math.round(vol * info.vMul)), t0, durSec);
        }
      });
      prCurrentPlayStep++;
    }
    tick();
    prTickTimer = setInterval(tick, Math.max(25, Math.round(stepMs)));
  };

  if (musSteps) musSteps.addEventListener("change", () => window.resizePianoRoll(musSteps.value));
  [musTempo, musMelVol, musBassVol, musLoop].forEach(el => {
    if (el) el.addEventListener("change", renderMusicCode);
  });

  // Inicializa já carregado com Pressure Cooker (1983) para ver o Piano Roll vivo!
  loadStringIntoChannel(0, MUSIC_PRESETS.pressure.melody);
  loadStringIntoChannel(1, MUSIC_PRESETS.pressure.bass);
  renderPianoRoll();
  renderMusicCode();
}
