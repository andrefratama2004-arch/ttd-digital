/* =====================================================
   TTD DIGITAL — script.js
   Smooth Pen Physics + Typed Signature + Auto-Crop PNG/SVG
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const canvasStage = document.getElementById("canvasStage");
  const canvas = document.getElementById("signCanvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const guideLine = document.getElementById("guideLine");
  const placeholder = document.getElementById("canvasPlaceholder");

  const tabBtns = document.querySelectorAll(".tab-btn");
  const drawControls = document.getElementById("drawControls");
  const typeControls = document.getElementById("typeControls");

  const undoBtn = document.getElementById("undoBtn");
  const redoBtn = document.getElementById("redoBtn");
  const clearBtn = document.getElementById("clearBtn");
  const downloadPngBtn = document.getElementById("downloadPngBtn");
  const downloadSvgBtn = document.getElementById("downloadSvgBtn");

  const guideCheck = document.getElementById("guideCheck");
  const checkerCheck = document.getElementById("checkerCheck");
  const autoCropCheck = document.getElementById("autoCropCheck");

  const colorSwatches = document.querySelectorAll(".color-swatch");
  const customColor = document.getElementById("customColor");

  const penSize = document.getElementById("penSize");
  const penSizeVal = document.getElementById("penSizeVal");
  const pressureCheck = document.getElementById("pressureCheck");

  const typedName = document.getElementById("typedName");
  const fontBtns = document.querySelectorAll(".font-btn");
  const typeSize = document.getElementById("typeSize");
  const typeSizeVal = document.getElementById("typeSizeVal");
  const typeSlant = document.getElementById("typeSlant");
  const typeSlantVal = document.getElementById("typeSlantVal");

  const state = {
    mode: "draw", // "draw" | "type"
    color: "#0f172a",
    baseWidth: 3.2,
    usePressure: true,
    fontFamily: "'Great Vibes', cursive",
    typeSize: 86,
    typeSlant: -6,
    strokes: [], // Array of strokes: { color, points: [{ x, y, w }] }
    redoStack: [],
    isDrawing: false,
    currentStroke: null,
    lastPoint: null,
    lastVelocity: 0,
    lastWidth: 3.2,
    cssWidth: 640,
    cssHeight: 360,
    dpr: Math.max(window.devicePixelRatio || 1, 2),
  };

  // Sesuaikan ukuran HiDPI canvas agar hasil cetak selalu tajam
  const resizeCanvas = () => {
    const rect = canvasStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    state.cssWidth = rect.width;
    state.cssHeight = rect.height;
    state.dpr = Math.max(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(rect.width * state.dpr);
    canvas.height = Math.round(rect.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    redraw();
  };

  const hasContent = () => {
    if (state.mode === "draw") return state.strokes.length > 0;
    return typedName.value.trim().length > 0;
  };

  const updateUI = () => {
    const content = hasContent();
    placeholder.classList.toggle("hidden", content || state.mode === "type");

    undoBtn.disabled = state.mode !== "draw" || state.strokes.length === 0;
    redoBtn.disabled = state.mode !== "draw" || state.redoStack.length === 0;
    clearBtn.disabled = !content;
    downloadPngBtn.disabled = !content;
    downloadSvgBtn.disabled = !content;
  };

  // Gambar satu goresan halus (Bezier + variasi ketebalan)
  const drawStroke = (stroke) => {
    const pts = stroke.points;
    if (pts.length === 0) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;

    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, pts[0].w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;

      ctx.beginPath();
      ctx.lineWidth = curr.w;
      if (i === 1) {
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(midX, midY);
      } else {
        const prevPrev = pts[i - 2];
        const prevMidX = (prevPrev.x + prev.x) / 2;
        const prevMidY = (prevPrev.y + prev.y) / 2;
        ctx.moveTo(prevMidX, prevMidY);
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      ctx.stroke();
    }

    // Ujung terakhir
    const last = pts[pts.length - 1];
    const beforeLast = pts[pts.length - 2];
    ctx.beginPath();
    ctx.lineWidth = last.w;
    ctx.moveTo((beforeLast.x + last.x) / 2, (beforeLast.y + last.y) / 2);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();

    ctx.restore();
  };

  const redraw = () => {
    ctx.clearRect(0, 0, state.cssWidth, state.cssHeight);

    if (state.mode === "draw") {
      state.strokes.forEach(drawStroke);
      if (state.currentStroke) {
        drawStroke(state.currentStroke);
      }
    } else {
      const text = typedName.value.trim();
      if (text) {
        ctx.save();
        ctx.translate(state.cssWidth / 2, state.cssHeight * 0.56);
        ctx.rotate((state.typeSlant * Math.PI) / 180);
        ctx.fillStyle = state.color;
        ctx.font = `${state.typeSize}px ${state.fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
    }

    updateUI();
  };

  // Pointer Events untuk Tulis Tangan (Mouse, Touchpad, Jari HP, Stylus)
  const getPoint = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      t: performance.now(),
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "draw") return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);

    const pt = getPoint(e);
    state.isDrawing = true;
    state.redoStack = [];
    state.lastPoint = pt;
    state.lastVelocity = 0;
    state.lastWidth = state.baseWidth;

    state.currentStroke = {
      color: state.color,
      points: [{ x: pt.x, y: pt.y, w: state.baseWidth }],
    };

    redraw();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!state.isDrawing || state.mode !== "draw") return;
    e.preventDefault();

    const pt = getPoint(e);
    const prev = state.lastPoint;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < 1.2) return;

    const dt = Math.max(1, pt.t - prev.t);
    const velocity = 0.7 * (dist / dt) + 0.3 * state.lastVelocity;
    state.lastVelocity = velocity;

    let targetWidth = state.baseWidth;
    if (state.usePressure) {
      const minW = Math.max(1, state.baseWidth * 0.48);
      const maxW = state.baseWidth * 1.32;
      targetWidth = Math.max(minW, Math.min(maxW, maxW - velocity * 1.15));
    }

    const smoothW = state.lastWidth * 0.65 + targetWidth * 0.35;
    state.lastWidth = smoothW;
    state.lastPoint = pt;

    state.currentStroke.points.push({ x: pt.x, y: pt.y, w: smoothW });
    redraw();
  });

  const finishStroke = () => {
    if (!state.isDrawing) return;
    state.isDrawing = false;
    if (state.currentStroke && state.currentStroke.points.length > 0) {
      state.strokes.push(state.currentStroke);
    }
    state.currentStroke = null;
    state.lastPoint = null;
    redraw();
  };

  canvas.addEventListener("pointerup", finishStroke);
  canvas.addEventListener("pointercancel", finishStroke);

  // Undo / Redo / Bersihkan
  undoBtn.addEventListener("click", () => {
    if (state.strokes.length === 0) return;
    state.redoStack.push(state.strokes.pop());
    redraw();
  });

  redoBtn.addEventListener("click", () => {
    if (state.redoStack.length === 0) return;
    state.strokes.push(state.redoStack.pop());
    redraw();
  });

  clearBtn.addEventListener("click", () => {
    if (state.mode === "draw") {
      state.strokes = [];
      state.redoStack = [];
    } else {
      typedName.value = "";
    }
    redraw();
  });

  // Ganti Mode (Tulis Tangan vs Ketik Nama)
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");

      state.mode = btn.dataset.mode;
      drawControls.classList.toggle("hidden", state.mode !== "draw");
      typeControls.classList.toggle("hidden", state.mode !== "type");
      canvasStage.classList.toggle("type-mode", state.mode === "type");
      redraw();
    });
  });

  // Toggles Tampilan
  guideCheck.addEventListener("change", () => {
    guideLine.classList.toggle("hidden", !guideCheck.checked);
  });

  checkerCheck.addEventListener("change", () => {
    const isChecker = checkerCheck.checked;
    canvasStage.classList.toggle("checker-mode", isChecker);
    canvasStage.classList.toggle("paper-mode", !isChecker);
  });

  // Warna Tinta
  const applyColor = (hex) => {
    state.color = hex;
    // Jika pilih tinta putih, otomatis aktifkan latar gelap/transparan agar terlihat
    if (hex.toLowerCase() === "#ffffff" && !checkerCheck.checked) {
      checkerCheck.checked = true;
      canvasStage.classList.add("checker-mode");
      canvasStage.classList.remove("paper-mode");
    }
    if (state.mode === "draw") {
      state.strokes.forEach((s) => {
        s.color = hex;
      });
    }
    redraw();
  };

  colorSwatches.forEach((sw) => {
    sw.addEventListener("click", () => {
      colorSwatches.forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
      customColor.value = sw.dataset.color;
      applyColor(sw.dataset.color);
    });
  });

  customColor.addEventListener("input", () => {
    colorSwatches.forEach((s) => s.classList.remove("active"));
    applyColor(customColor.value);
  });

  // Kontrol Mode Gambar
  penSize.addEventListener("input", () => {
    state.baseWidth = Number(penSize.value);
    penSizeVal.textContent = `${state.baseWidth.toFixed(1)}px`;
  });

  pressureCheck.addEventListener("change", () => {
    state.usePressure = pressureCheck.checked;
  });

  // Kontrol Mode Ketik
  typedName.addEventListener("input", redraw);

  fontBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      fontBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.fontFamily = btn.dataset.font;
      redraw();
    });
  });

  typeSize.addEventListener("input", () => {
    state.typeSize = Number(typeSize.value);
    typeSizeVal.textContent = `${state.typeSize}px`;
    redraw();
  });

  typeSlant.addEventListener("input", () => {
    state.typeSlant = Number(typeSlant.value);
    typeSlantVal.textContent = `${state.typeSlant}°`;
    redraw();
  });

  // Auto-Crop ruang kosong transparan di sekeliling tanda tangan
  const getCroppedCanvas = () => {
    if (!autoCropCheck.checked) return canvas;

    const w = canvas.width;
    const h = canvas.height;
    const imgData = ctx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = imgData[(y * w + x) * 4 + 3];
        if (alpha > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) return canvas;

    const pad = Math.round(24 * state.dpr);
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d").drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return out;
  };

  // Unduh PNG Transparan
  downloadPngBtn.addEventListener("click", () => {
    if (!hasContent()) return;
    const outCanvas = getCroppedCanvas();
    outCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tanda-tangan-transparan.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  });

  // Unduh SVG Vektor
  downloadSvgBtn.addEventListener("click", () => {
    if (!hasContent()) return;

    let svgContent = "";
    if (state.mode === "draw") {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      const paths = state.strokes.map((stroke) => {
        const pts = stroke.points;
        pts.forEach((p) => {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        });

        if (pts.length === 1) {
          return `<circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="${(pts[0].w / 2).toFixed(1)}" fill="${stroke.color}" />`;
        }

        let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const midX = ((prev.x + curr.x) / 2).toFixed(1);
          const midY = ((prev.y + curr.y) / 2).toFixed(1);
          d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${midX} ${midY}`;
        }
        const last = pts[pts.length - 1];
        d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
        return `<path d="${d}" fill="none" stroke="${stroke.color}" stroke-width="${state.baseWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" />`;
      });

      const pad = 20;
      const vx = autoCropCheck.checked ? Math.max(0, minX - pad) : 0;
      const vy = autoCropCheck.checked ? Math.max(0, minY - pad) : 0;
      const vw = autoCropCheck.checked ? Math.max(40, maxX - minX + pad * 2) : state.cssWidth;
      const vh = autoCropCheck.checked ? Math.max(40, maxY - minY + pad * 2) : state.cssHeight;

      svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" width="${Math.round(vw)}" height="${Math.round(vh)}">${paths.join("")}</svg>`;
    } else {
      const safeText = typedName.value
        .trim()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
      svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(state.cssWidth)} ${Math.round(state.cssHeight)}" width="${Math.round(state.cssWidth)}" height="${Math.round(state.cssHeight)}"><text x="50%" y="56%" text-anchor="middle" dominant-baseline="middle" fill="${state.color}" font-family="${state.fontFamily.replace(/'/g, "")}" font-size="${state.typeSize}" transform="rotate(${state.typeSlant} ${Math.round(state.cssWidth / 2)} ${Math.round(state.cssHeight * 0.56)})">${safeText}</text></svg>`;
    }

    const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tanda-tangan.svg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Hapus otomatis tanda tangan dari RAM browser saat tab ditutup
  window.addEventListener("pagehide", () => {
    state.strokes = [];
    state.redoStack = [];
    ctx.clearRect(0, 0, state.cssWidth, state.cssHeight);
  });

  // Inisialisasi & pantau ukuran layar + font siap
  window.addEventListener("resize", resizeCanvas);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resizeCanvas);
  }
  resizeCanvas();
});
