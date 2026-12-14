/* global window, document, localStorage, navigator, AudioContext, webkitAudioContext, Blob, URL, FileReader */
(function () {
  "use strict";

  const DATA = window.PROGRAM_DATA;
  if (!DATA || !DATA.schemaVersion) {
    document.body.innerHTML =
      '<div style="padding:20px;color:#fda4af;font-family:system-ui">Error: program-data.js failed to load.</div>';
    return;
  }

  const STORAGE_KEY = "liftlog:state";
  const STATE_SCHEMA_VERSION = 1;
  const MAX_RESTORE_BYTES = 2 * 1024 * 1024;

  // ---------- Utilities ----------
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatDuration(totalSec) {
    const clamped = Math.max(0, Math.floor(totalSec));
    const hrs = Math.floor(clamped / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = clamped % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatNum(n) {
    if (n == null || Number.isNaN(Number(n))) return "";
    const rounded = Math.round(Number(n) * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }

  function formatTemplate(tpl, vars) {
    return String(tpl || "").replace(/\{(\w+)\}/g, (_, k) =>
      vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""
    );
  }

  function getWeightUnit() {
    return (state && state.settings && state.settings.weightUnit) || DATA.meta.weightUnit || "kg";
  }

  function getUniqueRestPresets() {
    if (DATA.tracking && Array.isArray(DATA.tracking.restTimerPresetsSec) && DATA.tracking.restTimerPresetsSec.length) {
      return DATA.tracking.restTimerPresetsSec;
    }
    const set = new Set();
    Object.values(DATA.exercises || {}).forEach((ex) => {
      if (ex.restSec > 0) set.add(ex.restSec);
    });
    return Array.from(set).sort((a, b) => a - b).slice(0, 5);
  }

  // ---------- Loadable Inventory & Plate Math ----------
  function getSortedPlatesDesc(plates) {
    return (plates || [])
      .map(Number)
      .filter((p) => Number.isFinite(p) && p > 0)
      .sort((a, b) => b - a);
  }

  function getSmallestPlate(settings) {
    const sorted = getSortedPlatesDesc(settings.plates);
    return sorted.length ? sorted[sorted.length - 1] : 1.25;
  }

  function computePlateBreakdown(targetWeight, barWeight, plates) {
    const sorted = getSortedPlatesDesc(plates);
    const bar = Number(barWeight) || 0;
    const target = Math.max(bar, Number(targetWeight) || 0);
    if (!sorted.length) {
      return { exact: target === bar, loadedWeight: bar, perSide: [], lower: bar, higher: bar };
    }

    const minPlate = sorted[sorted.length - 1];
    const step = 2 * minPlate;
    const perSideRaw = Math.max(0, (target - bar) / 2);

    function greedilyBuild(sideTarget) {
      const chosen = [];
      let rem = Math.round(sideTarget * 1000) / 1000;
      for (const p of sorted) {
        while (rem + 0.0005 >= p) {
          chosen.push(p);
          rem = Math.round((rem - p) * 1000) / 1000;
        }
      }
      const sideSum = chosen.reduce((a, b) => a + b, 0);
      return {
        chosen,
        total: Math.round((bar + 2 * sideSum) * 1000) / 1000,
        remainder: rem
      };
    }

    const lowerTry = greedilyBuild(perSideRaw);
    const exact = Math.abs(lowerTry.total - target) < 0.001;
    const higherTarget = exact ? target : Math.round((lowerTry.total + step) * 1000) / 1000;
    const higherTry = greedilyBuild((higherTarget - bar) / 2);

    return {
      exact,
      loadedWeight: lowerTry.total,
      perSide: lowerTry.chosen,
      lower: lowerTry.total,
      higher: higherTry.total
    };
  }

  function getBarWeightById(barId, settings) {
    const found = (settings.bars || []).find((b) => b.id === barId);
    return found ? Number(found.weight) || 0 : 0;
  }

  function getLoadStep(variantObj, currentWeight, settings) {
    if (variantObj && Number(variantObj.loadStepOverride) > 0) {
      return Number(variantObj.loadStepOverride);
    }
    const type = variantObj ? variantObj.equipmentType : "machine_stack";
    const w = Number(currentWeight) || 0;
    if (type === "dumbbell") {
      return w < (Number(settings.dumbbellStepLowMax) || 10)
        ? Number(settings.dumbbellStepLow) || 2
        : Number(settings.dumbbellStepHigh) || 2.5;
    }
    if (type === "machine_stack") {
      return Number(settings.machineStackStep) || 5;
    }
    if (type === "barbell" || type === "smith" || type === "ez" || type === "plate_loaded") {
      return Math.round(2 * getSmallestPlate(settings) * 1000) / 1000;
    }
    return Number(settings.dumbbellStepLow) || 2;
  }

  function roundToLoadable(rawWeight, variantObj, settings) {
    const val = Math.max(0, Number(rawWeight) || 0);
    if (val === 0) return 0;
    const type = variantObj ? variantObj.equipmentType : "machine_stack";
    if (type === "barbell" || type === "smith" || type === "ez") {
      const bar = getBarWeightById(variantObj.barId, settings);
      if (val <= bar) return bar;
      const calc = computePlateBreakdown(val, bar, settings.plates);
      if (calc.exact) return calc.loadedWeight;
      return Math.abs(val - calc.lower) <= Math.abs(calc.higher - val) ? calc.lower : calc.higher;
    }
    if (type === "dumbbell") {
      const lowStep = Number(settings.dumbbellStepLow) || 2;
      const lowMax = Number(settings.dumbbellStepLowMax) || 10;
      const highStep = Number(settings.dumbbellStepHigh) || 2.5;
      if (val <= lowMax) {
        return Math.max(lowStep, Math.round(val / lowStep) * lowStep);
      }
      return Math.round(lowMax + Math.round((val - lowMax) / highStep) * highStep * 100) / 100;
    }
    const step = getLoadStep(variantObj, val, settings);
    return Math.max(0, Math.round(Math.round(val / step) * step * 100) / 100);
  }

  // ---------- Default State & Migration ----------
  function createDefaultState() {
    const firstWeek = DATA.cycle && DATA.cycle.length ? DATA.cycle[0].id : "w1";
    const firstDay = DATA.schedule && DATA.schedule.length ? DATA.schedule[0].id : "d1";
    return {
      schemaVersion: STATE_SCHEMA_VERSION,
      blockNumber: 1,
      activeTab: "workout",
      activeWeekId: firstWeek,
      activeDayId: firstDay,
      firstLaunchDismissed: false,
      lastBackupAt: null,
      backupReminderDismissedAt: null,
      settings: {
        unitSystem: DATA.meta.unitSystem || "METRIC",
        weightUnit: DATA.meta.weightUnit || "kg",
        bars: deepClone(DATA.equipment.bars || []),
        plates: deepClone(DATA.equipment.plates || []),
        dumbbellStepLow: DATA.equipment.dumbbellStepLow,
        dumbbellStepLowMax: DATA.equipment.dumbbellStepLowMax,
        dumbbellStepHigh: DATA.equipment.dumbbellStepHigh,
        machineStackStep: DATA.equipment.machineStackStep,
        calorieTarget: DATA.nutrition && DATA.nutrition.enabled ? DATA.nutrition.dailyCalories : null,
        restAutoStart: true
      },
      activeVariants: {},
      machineNotes: {},
      logs: {},
      carryOverHints: {},
      weighIns: {},
      habits: {},
      cardioLogs: {},
      calibratorHistory: [],
      archivedBlocks: []
    };
  }

  function migrate(raw) {
    if (!raw || typeof raw !== "object") return { ok: true, state: createDefaultState() };
    const v = Number(raw.schemaVersion || 0);
    if (v > STATE_SCHEMA_VERSION) {
      return {
        ok: false,
        error: `Saved data uses newer schema v${v} (this app supports up to v${STATE_SCHEMA_VERSION}). Update the app before restoring.`
      };
    }
    const base = createDefaultState();
    const merged = {
      ...base,
      ...raw,
      schemaVersion: STATE_SCHEMA_VERSION,
      settings: {
        ...base.settings,
        ...(raw.settings || {})
      }
    };
    if (!Array.isArray(merged.settings.bars) || !merged.settings.bars.length) {
      merged.settings.bars = deepClone(base.settings.bars);
    }
    if (!Array.isArray(merged.settings.plates) || !merged.settings.plates.length) {
      merged.settings.plates = deepClone(base.settings.plates);
    }
    const validWeekIds = new Set((DATA.cycle || []).map((w) => w.id));
    if (!validWeekIds.has(merged.activeWeekId)) merged.activeWeekId = base.activeWeekId;
    const validDayIds = new Set((DATA.schedule || []).map((d) => d.id));
    if (!validDayIds.has(merged.activeDayId)) merged.activeDayId = base.activeDayId;
    return { ok: true, state: merged };
  }

  let storageAvailable = true;
  let state = createDefaultState();
  let saveFlashTimer = null;

  function showStorageWarning(msg) {
    const el = document.getElementById("storage-warning-banner");
    const txt = document.getElementById("storage-warning-text");
    if (el && txt) {
      txt.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function loadState() {
    try {
      const rawStr = localStorage.getItem(STORAGE_KEY);
      if (!rawStr) {
        state = createDefaultState();
        return;
      }
      const parsed = JSON.parse(rawStr);
      const res = migrate(parsed);
      if (!res.ok) {
        showStorageWarning(res.error);
        state = createDefaultState();
      } else {
        state = res.state;
      }
    } catch (err) {
      storageAvailable = false;
      showStorageWarning("Local storage is unavailable or corrupted. Changes may not persist — export JSON backups.");
      state = createDefaultState();
    }
  }

  function saveState() {
    const ind = document.getElementById("save-indicator");
    if (ind) {
      ind.textContent = "Saving…";
      ind.classList.add("is-saving");
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageAvailable = true;
      if (ind) {
        clearTimeout(saveFlashTimer);
        saveFlashTimer = setTimeout(() => {
          ind.textContent = "Saved";
          ind.classList.remove("is-saving");
        }, 250);
      }
    } catch (err) {
      storageAvailable = false;
      if (ind) {
        ind.textContent = "Save err";
        ind.classList.remove("is-saving");
      }
      showStorageWarning("Storage full or blocked. Export a JSON backup immediately so you do not lose logs.");
    }
  }

  // ---------- Logging Data Access Helpers ----------
  function getVariant(exId) {
    return state.activeVariants[exId] === "backup" ? "backup" : "primary";
  }

  function getBlockLogs(blockNum) {
    const key = String(blockNum);
    if (!state.logs[key]) state.logs[key] = {};
    return state.logs[key];
  }

  function getExerciseSetLogs(blockNum, weekId, dayId, exId, variant) {
    return (
      ((((state.logs[String(blockNum)] || {})[weekId] || {})[dayId] || {})[exId] || {})[variant] || {}
    );
  }

  function setExerciseSetLog(blockNum, weekId, dayId, exId, variant, setIdx, patch) {
    const b = getBlockLogs(blockNum);
    if (!b[weekId]) b[weekId] = {};
    if (!b[weekId][dayId]) b[weekId][dayId] = {};
    if (!b[weekId][dayId][exId]) b[weekId][dayId][exId] = {};
    if (!b[weekId][dayId][exId][variant]) b[weekId][dayId][exId][variant] = {};
    const prev = b[weekId][dayId][exId][variant][setIdx] || { weight: "", reps: "", done: false };
    b[weekId][dayId][exId][variant][setIdx] = { ...prev, ...patch };
    saveState();
  }

  function getMachineNote(exId, variant) {
    return (state.machineNotes[exId] && state.machineNotes[exId][variant]) || "";
  }

  function setMachineNote(exId, variant, text) {
    if (!state.machineNotes[exId]) state.machineNotes[exId] = {};
    state.machineNotes[exId][variant] = text;
    saveState();
  }

  function getWeekObj(weekId) {
    return DATA.cycle.find((w) => w.id === weekId) || DATA.cycle[0];
  }

  function getDayObj(dayId) {
    return DATA.schedule.find((d) => d.id === dayId) || DATA.schedule[0];
  }

  function getSetCountForWeek(exDef, weekObj) {
    if (weekObj.fixedSets != null && weekObj.fixedSets > 0) return weekObj.fixedSets;
    const mult = Number(weekObj.setMultiplier || 1);
    return Math.max(1, Math.round(exDef.sets * mult));
  }

  function getRirForWeek(exDef, weekObj) {
    if (weekObj.rirOverride) return weekObj.rirOverride;
    if (exDef.rir && exDef.rir[weekObj.rirPhase]) return exDef.rir[weekObj.rirPhase];
    return exDef.rir ? exDef.rir.push || exDef.rir.early || "" : "";
  }

  function getPrevWeekRecord(weekId, dayId, exId, variant) {
    const idx = DATA.cycle.findIndex((w) => w.id === weekId);
    for (let i = idx - 1; i >= 0; i -= 1) {
      const prevW = DATA.cycle[i];
      if (prevW.type === "deload") continue;
      const sets = getExerciseSetLogs(state.blockNumber, prevW.id, dayId, exId, variant);
      const entries = Object.keys(sets)
        .map((k) => ({ idx: Number(k), ...sets[k] }))
        .filter((s) => s.weight !== "" || s.reps !== "")
        .sort((a, b) => a.idx - b.idx);
      if (entries.length) {
        return { sourceLabel: prevW.shortLabel, entries };
      }
    }
    const hint = state.carryOverHints && state.carryOverHints[`${exId}:${variant}`];
    if (hint && hint.length) {
      return { sourceLabel: `Block ${Math.max(1, state.blockNumber - 1)}`, entries: hint };
    }
    return null;
  }

  function getLastHardWeekWeight(weekId, dayId, exId, variant) {
    const rec = getPrevWeekRecord(weekId, dayId, exId, variant);
    if (!rec) return null;
    for (const e of rec.entries) {
      const w = Number(e.weight);
      if (Number.isFinite(w) && w > 0) return w;
    }
    return null;
  }

  function isDayComplete(weekId, dayId) {
    const weekObj = getWeekObj(weekId);
    const dayObj = getDayObj(dayId);
    if (!dayObj || !dayObj.exerciseIds.length) return false;
    let totalSets = 0;
    let doneSets = 0;
    dayObj.exerciseIds.forEach((exId) => {
      const exDef = DATA.exercises[exId];
      if (!exDef) return;
      const count = getSetCountForWeek(exDef, weekObj);
      const variant = getVariant(exId);
      const logs = getExerciseSetLogs(state.blockNumber, weekId, dayId, exId, variant);
      totalSets += count;
      for (let i = 0; i < count; i += 1) {
        if (logs[i] && logs[i].done) doneSets += 1;
      }
    });
    return totalSets > 0 && doneSets === totalSets;
  }

  function isWeekComplete(weekId) {
    return DATA.schedule.length > 0 && DATA.schedule.every((d) => isDayComplete(weekId, d.id));
  }

  // ---------- Progression Nudge Engine (100% Data-Driven) ----------
  function countStallWeeks(weekId, dayId, exId, variant) {
    const idx = DATA.cycle.findIndex((w) => w.id === weekId);
    const snapshots = [];
    for (let i = idx; i >= 0; i -= 1) {
      const w = DATA.cycle[i];
      if (w.type === "deload") continue;
      const logs = getExerciseSetLogs(state.blockNumber, w.id, dayId, exId, variant);
      const vals = Object.values(logs).filter((s) => Number(s.weight) > 0 && Number(s.reps) > 0);
      if (!vals.length) continue;
      const topW = Math.max(...vals.map((s) => Number(s.weight)));
      const totalReps = vals.reduce((acc, s) => acc + Number(s.reps), 0);
      snapshots.push({ topW, totalReps });
    }
    if (snapshots.length < 3) return 0;
    let stalled = 0;
    for (let i = 0; i < snapshots.length - 1; i += 1) {
      const cur = snapshots[i];
      const prev = snapshots[i + 1];
      if (cur.topW <= prev.topW && cur.totalReps <= prev.totalReps) {
        stalled += 1;
      } else {
        break;
      }
    }
    return stalled;
  }

  function evaluateNudge(exDef, variantObj, weekObj, dayId, setCount, setLogs) {
    const rule = DATA.progression[exDef.progressionRule];
    if (!rule) return null;
    const unit = getWeightUnit();

    if (weekObj.type === "deload") {
      const refWeight = getLastHardWeekWeight(weekObj.id, dayId, exDef.id, getVariant(exDef.id));
      if (refWeight) {
        const target = roundToLoadable(refWeight * (weekObj.loadMultiplier || 0.85), variantObj, state.settings);
        return {
          tone: "info",
          text: `Deload target: ~${formatNum(target)} ${unit} (${Math.round((weekObj.loadMultiplier || 0.85) * 100)}% of last hard week) at ${getRirForWeek(exDef, weekObj)} RIR.`
        };
      }
      return { tone: "info", text: `Deload week: ${setCount} light sets at ${getRirForWeek(exDef, weekObj)} RIR.` };
    }

    const filled = [];
    for (let i = 0; i < setCount; i += 1) {
      const s = setLogs[i];
      if (s && s.weight !== "" && s.reps !== "") {
        filled.push({ idx: i, weight: Number(s.weight), reps: Number(s.reps) });
      }
    }
    if (!filled.length) return null;

    const first = filled[0];
    const step = getLoadStep(variantObj, first.weight, state.settings);
    const nextWeight = roundToLoadable(first.weight + step, variantObj, state.settings);
    const set1Target = exDef.repMax + (rule.extraRepsSet1ForBump || 0);

    // Mid-session bump check after Set 1 only
    if (filled.length === 1 && first.reps >= exDef.repMax + (rule.midSessionBumpExcessReps || 2)) {
      return {
        tone: "up",
        text: formatTemplate(rule.midSessionBumpTemplate, {
          excess: rule.midSessionBumpExcessReps,
          step: formatNum(step),
          unit,
          nextWeight: formatNum(nextWeight)
        })
      };
    }

    // Stall detection once session sets are logged
    if (filled.length === setCount) {
      const stallWeeks = countStallWeeks(weekObj.id, dayId, exDef.id, getVariant(exDef.id));
      if (stallWeeks >= (rule.stallWeeksThreshold || 2)) {
        const resetWeight = roundToLoadable(
          first.weight * (1 - (rule.stallResetPct || 0.075)),
          variantObj,
          state.settings
        );
        return {
          tone: "warn",
          text: formatTemplate(rule.stallTemplate, {
            stallWeeks,
            resetWeight: formatNum(resetWeight),
            unit
          })
        };
      }

      const anyBelowFloor = filled.some((s) => s.reps < exDef.repMin);
      if (anyBelowFloor) {
        return {
          tone: "warn",
          text: formatTemplate(rule.missFloorTemplate, {
            min: exDef.repMin,
            weight: formatNum(first.weight),
            unit
          })
        };
      }

      const allAtMax = filled.every((s) => s.reps >= exDef.repMax);
      const set1Met = first.reps >= set1Target;
      if ((rule.requireAllSetsAtMax ? allAtMax : true) && set1Met) {
        return {
          tone: "up",
          text: formatTemplate(rule.bumpTemplate, {
            max: exDef.repMax,
            set1Target,
            step: formatNum(step),
            unit,
            nextWeight: formatNum(nextWeight)
          })
        };
      }

      return {
        tone: "info",
        text: formatTemplate(rule.holdTemplate, {
          weight: formatNum(first.weight),
          unit,
          max: exDef.repMax,
          set1Target,
          step: formatNum(step)
        })
      };
    }

    return null;
  }

  // ---------- Web Audio Chime (No External Audio) ----------
  let audioCtx = null;

  function unlockAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (_) {
      // Ignore audio unlock errors
    }
  }

  function playRestChime() {
    try {
      unlockAudio();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.18);
        gain.gain.setValueAtTime(0.001, now + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.18 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.28);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 0.3);
      });
    } catch (_) {
      // Ignore audio errors
    }
    if (navigator.vibrate) {
      navigator.vibrate([180, 90, 180]);
    }
  }

  // ---------- Session Stopwatch (Date.now() based) ----------
  const stopwatch = {
    running: false,
    startedAt: 0,
    accumulatedMs: 0,
    intervalId: null
  };

  function getStopwatchElapsedSec() {
    const ms = stopwatch.running
      ? stopwatch.accumulatedMs + (Date.now() - stopwatch.startedAt)
      : stopwatch.accumulatedMs;
    return Math.floor(ms / 1000);
  }

  function updateStopwatchUI() {
    const sec = getStopwatchElapsedSec();
    const btn = document.getElementById("btn-stopwatch");
    const disp = document.getElementById("stopwatch-display");
    const paceEl = document.getElementById("stopwatch-pace");
    if (!btn || !disp || !paceEl) return;

    disp.textContent = formatDuration(sec);
    btn.classList.toggle("running", stopwatch.running);
    btn.classList.remove("pace-warn", "pace-over");

    const pacing = DATA.meta.sessionPacing;
    if (pacing && sec > 0) {
      const capSec = (pacing.capMinutes || DATA.meta.sessionCapMinutes || 60) * 60;
      const warnSec = capSec * (pacing.warnAtPct || 0.85);
      if (sec >= capSec) {
        btn.classList.add("pace-over");
        paceEl.textContent = "Over cap";
      } else if (sec >= warnSec) {
        btn.classList.add("pace-warn");
        paceEl.textContent = "Wrap up";
      } else {
        paceEl.textContent = `/${pacing.capMinutes}m`;
      }
    } else {
      paceEl.textContent = "";
    }
  }

  function toggleStopwatch() {
    unlockAudio();
    if (stopwatch.running) {
      stopwatch.accumulatedMs += Date.now() - stopwatch.startedAt;
      stopwatch.running = false;
      clearInterval(stopwatch.intervalId);
      stopwatch.intervalId = null;
    } else {
      stopwatch.startedAt = Date.now();
      stopwatch.running = true;
      stopwatch.intervalId = setInterval(updateStopwatchUI, 500);
    }
    updateStopwatchUI();
  }

  function resetStopwatch() {
    stopwatch.running = false;
    stopwatch.accumulatedMs = 0;
    stopwatch.startedAt = 0;
    clearInterval(stopwatch.intervalId);
    stopwatch.intervalId = null;
    updateStopwatchUI();
  }

  // ---------- Floating Rest Timer (Date.now() end-time math) ----------
  const restTimer = {
    visible: false,
    running: false,
    totalSec: 90,
    remainingMs: 0,
    endTime: 0,
    label: "Rest",
    intervalId: null
  };

  function startRestTimer(seconds, label) {
    unlockAudio();
    const sec = Math.max(5, Number(seconds) || 60);
    restTimer.visible = true;
    restTimer.running = true;
    restTimer.totalSec = sec;
    restTimer.remainingMs = sec * 1000;
    restTimer.endTime = Date.now() + restTimer.remainingMs;
    restTimer.label = label || "Rest";
    if (!restTimer.intervalId) {
      restTimer.intervalId = setInterval(tickRestTimer, 200);
    }
    updateRestTimerUI();
  }

  function tickRestTimer() {
    if (!restTimer.running) return;
    const rem = restTimer.endTime - Date.now();
    if (rem <= 0) {
      restTimer.remainingMs = 0;
      restTimer.running = false;
      clearInterval(restTimer.intervalId);
      restTimer.intervalId = null;
      updateRestTimerUI();
      playRestChime();
      return;
    }
    restTimer.remainingMs = rem;
    updateRestTimerUI();
  }

  function adjustRestTimer(deltaSec) {
    unlockAudio();
    const curMs = restTimer.running ? Math.max(0, restTimer.endTime - Date.now()) : restTimer.remainingMs;
    const nextMs = Math.max(5000, curMs + deltaSec * 1000);
    restTimer.remainingMs = nextMs;
    restTimer.totalSec = Math.max(restTimer.totalSec, Math.ceil(nextMs / 1000));
    if (restTimer.running) {
      restTimer.endTime = Date.now() + nextMs;
    }
    updateRestTimerUI();
  }

  function toggleRestTimer() {
    unlockAudio();
    if (!restTimer.visible) return;
    if (restTimer.running) {
      restTimer.remainingMs = Math.max(0, restTimer.endTime - Date.now());
      restTimer.running = false;
      clearInterval(restTimer.intervalId);
      restTimer.intervalId = null;
    } else {
      if (restTimer.remainingMs <= 0) {
        restTimer.remainingMs = restTimer.totalSec * 1000;
      }
      restTimer.endTime = Date.now() + restTimer.remainingMs;
      restTimer.running = true;
      restTimer.intervalId = setInterval(tickRestTimer, 200);
    }
    updateRestTimerUI();
  }

  function closeRestTimer() {
    restTimer.visible = false;
    restTimer.running = false;
    clearInterval(restTimer.intervalId);
    restTimer.intervalId = null;
    updateRestTimerUI();
  }

  function updateRestTimerUI() {
    const bar = document.getElementById("rest-timer-bar");
    const disp = document.getElementById("rest-timer-display");
    const lbl = document.getElementById("rest-timer-label");
    const fill = document.getElementById("rest-progress-fill");
    const toggleBtn = document.getElementById("btn-rest-toggle");
    if (!bar) return;

    bar.classList.toggle("hidden", !restTimer.visible);
    if (!restTimer.visible) return;

    const remMs = restTimer.running ? Math.max(0, restTimer.endTime - Date.now()) : restTimer.remainingMs;
    const remSec = Math.ceil(remMs / 1000);
    disp.textContent = remSec === 0 ? "Done!" : formatDuration(remSec);
    lbl.textContent = restTimer.label;
    toggleBtn.textContent = restTimer.running ? "Pause" : remSec === 0 ? "Restart" : "Resume";
    const pct = restTimer.totalSec > 0 ? Math.min(100, Math.max(0, ((restTimer.totalSec * 1000 - remMs) / (restTimer.totalSec * 1000)) * 100)) : 0;
    fill.style.width = `${pct}%`;
  }

  // ---------- Screen Wake Lock ----------
  let wakeLockDesired = false;
  let wakeLockSentinel = null;

  async function requestWakeLock() {
    const btn = document.getElementById("btn-wakelock");
    if (!("wakeLock" in navigator)) {
      if (btn) btn.textContent = "Screen: N/A";
      return;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinel.addEventListener("release", () => {
        wakeLockSentinel = null;
        updateWakeLockUI();
      });
    } catch (_) {
      wakeLockDesired = false;
    }
    updateWakeLockUI();
  }

  async function releaseWakeLock() {
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch (_) {
        // Ignore
      }
      wakeLockSentinel = null;
    }
    updateWakeLockUI();
  }

  function updateWakeLockUI() {
    const btn = document.getElementById("btn-wakelock");
    if (!btn) return;
    const supported = "wakeLock" in navigator;
    if (!supported) {
      btn.textContent = "Screen: N/A";
      btn.disabled = true;
      return;
    }
    const active = Boolean(wakeLockDesired && wakeLockSentinel);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.textContent = active ? "Screen: Awake" : "Screen: Auto";
  }

  async function toggleWakeLock() {
    wakeLockDesired = !wakeLockDesired;
    if (wakeLockDesired) {
      await requestWakeLock();
    } else {
      await releaseWakeLock();
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (wakeLockDesired && !wakeLockSentinel) requestWakeLock();
      if (restTimer.running) tickRestTimer();
      if (stopwatch.running) updateStopwatchUI();
    }
  });

  // ---------- Navigation Visibility (Plan-Driven per H9) ----------
  function getAvailableTabs() {
    const tabs = [{ id: "workout", label: "Workout" }];
    const hasTrack =
      Boolean(DATA.tracking && DATA.tracking.trackBodyweight) ||
      Boolean(DATA.tracking && DATA.tracking.habits && DATA.tracking.habits.length) ||
      Boolean(DATA.cardio);
    if (hasTrack) {
      tabs.push({ id: "track", label: DATA.cardio ? "Body & Cardio" : "Body & Habits" });
    }
    tabs.push({ id: "progress", label: "Progress" });
    if (DATA.nutrition && DATA.nutrition.enabled) {
      tabs.push({ id: "nutrition", label: "Nutrition" });
    }
    return tabs;
  }

  function renderNav() {
    const nav = document.getElementById("bottom-nav");
    const tabs = getAvailableTabs();
    if (!tabs.some((t) => t.id === state.activeTab)) {
      state.activeTab = tabs[0].id;
    }
    nav.innerHTML = tabs
      .map(
        (t) => `
      <button type="button" class="nav-btn ${state.activeTab === t.id ? "active" : ""}" data-tab="${t.id}">
        <span class="nav-dot"></span>
        <span>${escapeHtml(t.label)}</span>
      </button>`
      )
      .join("");

    ["workout", "track", "progress", "nutrition"].forEach((id) => {
      const panel = document.getElementById(`tab-${id}`);
      if (panel) panel.classList.toggle("hidden", state.activeTab !== id);
    });
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    saveState();
    renderNav();
    renderActiveTab();
  }

  // ---------- Render: Workout Tab ----------
  function renderWorkoutTab() {
    const container = document.getElementById("tab-workout");
    const weekObj = getWeekObj(state.activeWeekId);
    const dayObj = getDayObj(state.activeDayId);
    const unit = getWeightUnit();

    const weekStripHtml = DATA.cycle
      .map((w) => {
        const done = isWeekComplete(w.id);
        return `
        <button type="button"
          class="pill-btn type-${escapeHtml(w.type)} ${w.id === weekObj.id ? "active" : ""} ${done ? "done" : ""}"
          data-select-week="${escapeHtml(w.id)}">
          <span>${escapeHtml(w.shortLabel)}</span>
          <small>${escapeHtml(w.typeLabel)}</small>
        </button>`;
      })
      .join("");

    const dayStripHtml = DATA.schedule
      .map((d) => {
        const done = isDayComplete(weekObj.id, d.id);
        return `
        <button type="button"
          class="pill-btn ${d.id === dayObj.id ? "active" : ""} ${done ? "done" : ""}"
          data-select-day="${escapeHtml(d.id)}">
          <span>${escapeHtml(d.label)}</span>
          <small>${escapeHtml(d.suggestedDay || "")}</small>
        </button>`;
      })
      .join("");

    // Warm-up card based on day's first lift
    const firstExId = dayObj.exerciseIds[0];
    const firstEx = DATA.exercises[firstExId];
    const firstVariantKey = firstEx ? getVariant(firstExId) : "primary";
    const firstVariantObj = firstEx ? firstEx[firstVariantKey] : null;
    const curFirstLogs = firstEx
      ? getExerciseSetLogs(state.blockNumber, weekObj.id, dayObj.id, firstExId, firstVariantKey)
      : {};
    let refWorkWeight = curFirstLogs[0] && Number(curFirstLogs[0].weight) > 0 ? Number(curFirstLogs[0].weight) : null;
    if (!refWorkWeight && firstEx) {
      refWorkWeight = getLastHardWeekWeight(weekObj.id, dayObj.id, firstExId, firstVariantKey);
      if (refWorkWeight && weekObj.type === "deload") {
        refWorkWeight = roundToLoadable(refWorkWeight * (weekObj.loadMultiplier || 0.85), firstVariantObj, state.settings);
      }
    }

    const warmupStepsHtml =
      DATA.warmup && Array.isArray(DATA.warmup.steps)
        ? DATA.warmup.steps
            .map((st) => {
              const wVal =
                refWorkWeight && firstVariantObj
                  ? `${formatNum(roundToLoadable(refWorkWeight * st.pct, firstVariantObj, state.settings))} ${unit}`
                  : `${Math.round(st.pct * 100)}% working`;
              return `
              <div class="warmup-step">
                <strong>${escapeHtml(wVal)} × ${escapeHtml(st.reps)}</strong>
                <span>${escapeHtml(st.label)} · Rest ${st.restSec}s</span>
              </div>`;
            })
            .join("")
        : "";

    const legendHtml =
      DATA.meta.legendTerms && DATA.meta.legendTerms.length
        ? `<div class="small-note" style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px;">
            ${DATA.meta.legendTerms
              .map((t) => `<div><strong>${escapeHtml(t.label)}:</strong> ${escapeHtml(t.text)}</div>`)
              .join("")}
          </div>`
        : "";

    const warmupCardHtml = DATA.warmup
      ? `<details class="accordion">
          <summary>${escapeHtml(DATA.warmup.title)} ${firstVariantObj ? `· ${escapeHtml(firstVariantObj.name)}` : ""}</summary>
          <div class="accordion-body">
            <p class="small-note">${escapeHtml(DATA.warmup.note)}</p>
            <div class="warmup-grid">${warmupStepsHtml}</div>
            ${legendHtml}
          </div>
        </details>`
      : "";

    const cardsHtml = dayObj.exerciseIds
      .map((exId) => {
        const ex = DATA.exercises[exId];
        if (!ex) return "";
        const variantKey = getVariant(exId);
        const variantObj = ex[variantKey] || ex.primary;
        const setCount = getSetCountForWeek(ex, weekObj);
        const rirText = getRirForWeek(ex, weekObj);
        const setLogs = getExerciseSetLogs(state.blockNumber, weekObj.id, dayObj.id, exId, variantKey);
        const prevRec = getPrevWeekRecord(weekObj.id, dayObj.id, exId, variantKey);
        const noteVal = getMachineNote(exId, variantKey);

        let allDone = true;
        const setRowsHtml = [];
        for (let i = 0; i < setCount; i += 1) {
          const s = setLogs[i] || { weight: "", reps: "", done: false };
          if (!s.done) allDone = false;
          setRowsHtml.push(`
            <div class="set-row">
              <div class="set-num">${i + 1}</div>
              <input class="set-input" type="number" inputmode="decimal" step="any" min="0"
                placeholder="${escapeHtml(unit)}" aria-label="Set ${i + 1} weight"
                value="${escapeHtml(s.weight)}"
                data-log-field="weight" data-ex="${escapeHtml(exId)}" data-set="${i}">
              <input class="set-input" type="number" inputmode="numeric" step="1" min="0"
                placeholder="${ex.repMin}-${ex.repMax}" aria-label="Set ${i + 1} reps"
                value="${escapeHtml(s.reps)}"
                data-log-field="reps" data-ex="${escapeHtml(exId)}" data-set="${i}">
              <button type="button" class="set-check-btn ${s.done ? "checked" : ""}"
                aria-label="Mark set ${i + 1} done" aria-pressed="${s.done ? "true" : "false"}"
                data-toggle-set="${escapeHtml(exId)}" data-set="${i}">✓</button>
            </div>`);
        }

        const prevSummary = prevRec
          ? prevRec.entries
              .map((e) => `${formatNum(e.weight)}${unit}×${e.reps}`)
              .join(" · ")
          : "No previous log for this variant yet";

        const nudge = evaluateNudge(ex, variantObj, weekObj, dayObj.id, setCount, setLogs);
        const nudgeHtml = nudge
          ? `<div class="nudge-box ${nudge.tone === "up" ? "nudge-up" : nudge.tone === "warn" ? "nudge-warn" : ""}" data-nudge="${escapeHtml(exId)}">${escapeHtml(nudge.text)}</div>`
          : `<div class="nudge-box hidden" data-nudge="${escapeHtml(exId)}"></div>`;

        return `
        <article class="exercise-card ${allDone ? "is-complete" : ""}" data-ex-card="${escapeHtml(exId)}">
          ${ex.supersetGroup ? `<div class="superset-tag">${escapeHtml(ex.supersetGroup)}</div>` : ""}
          <div class="ex-head">
            <div class="ex-title-wrap">
              <span class="ex-order">${escapeHtml(ex.orderLabel)}</span>
              <h3 class="ex-name">${escapeHtml(variantObj.name)}</h3>
              <div class="ex-muscles">${escapeHtml((ex.muscles || []).join(" · "))}</div>
            </div>
            <button type="button" class="variant-toggle ${variantKey === "backup" ? "is-backup" : ""}" data-toggle-variant="${escapeHtml(exId)}">
              ${variantKey === "backup" ? "Using Backup ⇄" : "If Busy / Backup"}
            </button>
          </div>

          <div class="meta-chips">
            <span class="meta-chip tabular">${setCount} × ${ex.repMin}-${ex.repMax} ${escapeHtml(ex.repUnit || "reps")}</span>
            <span class="meta-chip">RIR ${escapeHtml(rirText)}</span>
            <button type="button" class="meta-chip meta-chip-btn" data-start-rest="${ex.restSec}" data-rest-label="${escapeHtml(variantObj.name)}">
              ⏱ Rest ${escapeHtml(ex.restLabel || `${ex.restSec}s`)}
            </button>
          </div>

          <div class="speed-line"><strong>Speed:</strong> ${escapeHtml(variantObj.speed)}</div>

          <div class="prev-recall-row">
            <span class="prev-recall-text tabular">${prevRec ? `<strong>${escapeHtml(prevRec.sourceLabel)}:</strong> ` : ""}${escapeHtml(prevSummary)}</span>
            ${prevRec ? `<button type="button" class="btn-ghost-small" data-fill-prev="${escapeHtml(exId)}">Fill Prev</button>` : ""}
          </div>

          <div class="sets-table">
            <div class="set-row set-header">
              <div style="text-align:center">Set</div>
              <div style="text-align:center">Weight (${escapeHtml(unit)})</div>
              <div style="text-align:center">Reps</div>
              <div style="text-align:center">Done</div>
            </div>
            ${setRowsHtml.join("")}
          </div>

          ${nudgeHtml}

          <input class="machine-note-input" type="text"
            placeholder="Pin / seat / bench note (${variantKey === "backup" ? "Backup" : "Primary"})…"
            value="${escapeHtml(noteVal)}"
            data-machine-note="${escapeHtml(exId)}">

          <details class="cues-details">
            <summary>Form cues</summary>
            <ul class="cues-list">
              ${(variantObj.cues || []).map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
            </ul>
          </details>
        </article>`;
      })
      .join("");

    container.innerHTML = `
      <div class="selector-strip" aria-label="Select week">${weekStripHtml}</div>
      <div class="selector-strip" aria-label="Select training day">${dayStripHtml}</div>
      <div class="week-banner type-${escapeHtml(weekObj.type)}">
        <strong>${escapeHtml(weekObj.label)} (${escapeHtml(weekObj.typeLabel)}) · ${escapeHtml(dayObj.label)}</strong>
        <div>${escapeHtml(weekObj.note)}</div>
        ${dayObj.focus ? `<div class="small-note">Focus: ${escapeHtml(dayObj.focus)} ${dayObj.estimatedMinutes ? `· Est. ~${formatNum(dayObj.estimatedMinutes)} min` : ""}</div>` : ""}
        ${DATA.cycleMeta && DATA.cycleMeta.earlyDeloadNote && weekObj.type !== "deload" ? `<div class="small-note">${escapeHtml(DATA.cycleMeta.earlyDeloadNote)}</div>` : ""}
      </div>
      ${warmupCardHtml}
      ${cardsHtml}
    `;
  }

  // ---------- Render: Body, Cardio & Habits Tab ----------
  function getWeekWeighInStats(weekId) {
    const blockMap = (state.weighIns[String(state.blockNumber)] || {})[weekId] || {};
    const vals = Object.values(blockMap)
      .map(Number)
      .filter((v) => Number.isFinite(v) && v > 0);
    if (!vals.length) return { count: 0, avg: null };
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { count: vals.length, avg: Math.round(avg * 100) / 100 };
  }

  function evaluateCalibrator() {
    const cal = DATA.tracking && DATA.tracking.calibrator;
    if (!cal || !cal.enabled) return null;
    const minN = cal.minWeighInsPerWeek || 4;
    const win = cal.windowWeeks || 2;
    const unit = getWeightUnit();

    const weekStats = DATA.cycle.map((w) => ({ week: w, ...getWeekWeighInStats(w.id) }));
    let latestIdx = -1;
    for (let i = weekStats.length - 1; i >= 0; i -= 1) {
      if (weekStats[i].count >= minN) {
        latestIdx = i;
        break;
      }
    }

    if (latestIdx < win || weekStats[latestIdx - win].count < minN) {
      return {
        ready: false,
        message: formatTemplate(cal.messages.needData, { min: minN, window: win })
      };
    }

    const cur = weekStats[latestIdx];
    const base = weekStats[latestIdx - win];
    const ratePerWeek = Math.round(((cur.avg - base.avg) / win) * 1000) / 1000;
    const dir = cal.goalDirection || DATA.meta.goalDirection || "GAIN";
    const step = cal.stepKcal || 125;

    let deltaKcal = 0;
    let message = "";

    if (dir === "GAIN") {
      if (ratePerWeek < cal.lowThresholdKgPerWeek) {
        deltaKcal = step;
        message = formatTemplate(cal.messages.below, { low: cal.lowThresholdKgPerWeek, unit, step });
      } else if (ratePerWeek > cal.highThresholdKgPerWeek) {
        deltaKcal = -step;
        message = formatTemplate(cal.messages.above, { high: cal.highThresholdKgPerWeek, unit, step });
      } else {
        deltaKcal = 0;
        message = formatTemplate(cal.messages.onTrack, {
          low: cal.lowThresholdKgPerWeek,
          high: cal.highThresholdKgPerWeek,
          unit
        });
      }
    } else if (dir === "LOSE") {
      const lossRate = -ratePerWeek;
      if (lossRate < cal.lowThresholdKgPerWeek) {
        deltaKcal = -step;
        message = formatTemplate(cal.messages.below, { low: cal.lowThresholdKgPerWeek, unit, step });
      } else if (lossRate > cal.highThresholdKgPerWeek) {
        deltaKcal = step;
        message = formatTemplate(cal.messages.above, { high: cal.highThresholdKgPerWeek, unit, step });
      } else {
        deltaKcal = 0;
        message = formatTemplate(cal.messages.onTrack, {
          low: cal.lowThresholdKgPerWeek,
          high: cal.highThresholdKgPerWeek,
          unit
        });
      }
    } else {
      // MAINTAIN
      if (ratePerWeek < -Math.abs(cal.lowThresholdKgPerWeek)) {
        deltaKcal = step;
        message = `Trend is down (${formatNum(ratePerWeek)} ${unit}/wk) — consider adding +${step} kcal/day.`;
      } else if (ratePerWeek > Math.abs(cal.highThresholdKgPerWeek)) {
        deltaKcal = -step;
        message = `Trend is up (+${formatNum(ratePerWeek)} ${unit}/wk) — consider trimming -${step} kcal/day.`;
      } else {
        deltaKcal = 0;
        message = `Weight trend (${formatNum(ratePerWeek)} ${unit}/wk) is steady — hold calories.`;
      }
    }

    return {
      ready: true,
      fromLabel: base.week.shortLabel,
      toLabel: cur.week.shortLabel,
      fromAvg: base.avg,
      toAvg: cur.avg,
      ratePerWeek,
      deltaKcal,
      message
    };
  }

  function renderTrackTab() {
    const container = document.getElementById("tab-track");
    const unit = getWeightUnit();
    const parts = [];

    if (DATA.tracking && DATA.tracking.trackBodyweight) {
      const slots = DATA.tracking.weighInSlotsPerWeek || 7;
      const dayLabels = DATA.tracking.weighInDayLabels || Array.from({ length: slots }, (_, i) => `D${i + 1}`);
      const blockWeigh = state.weighIns[String(state.blockNumber)] || {};

      const rowsHtml = DATA.cycle
        .map((w) => {
          const wMap = blockWeigh[w.id] || {};
          const stats = getWeekWeighInStats(w.id);
          const cells = Array.from({ length: slots }, (_, i) => {
            const val = wMap[i] != null ? wMap[i] : "";
            return `<td><input class="weigh-input" type="number" inputmode="decimal" step="0.1" min="20" max="300"
              aria-label="${escapeHtml(w.label)} ${escapeHtml(dayLabels[i] || `Day ${i + 1}`)}"
              value="${escapeHtml(val)}" data-weigh-week="${escapeHtml(w.id)}" data-weigh-slot="${i}"></td>`;
          }).join("");
          return `<tr>
            <th>${escapeHtml(w.shortLabel)}</th>
            ${cells}
            <td class="avg-cell">${stats.avg != null ? `${formatNum(stats.avg)}` : "—"}</td>
          </tr>`;
        })
        .join("");

      const cal = evaluateCalibrator();
      const calHtml = cal
        ? `<div class="calibrator-box">
            <strong>Adaptive Calorie Calibrator</strong>
            ${
              cal.ready
                ? `<div class="tabular"><strong>${escapeHtml(cal.fromLabel)} (${formatNum(cal.fromAvg)} ${unit}) → ${escapeHtml(cal.toLabel)} (${formatNum(cal.toAvg)} ${unit}):</strong> ${cal.ratePerWeek >= 0 ? "+" : ""}${formatNum(cal.ratePerWeek)} ${unit}/wk</div>`
                : ""
            }
            <div>${escapeHtml(cal.message)}</div>
            ${
              cal.ready && cal.deltaKcal !== 0 && DATA.nutrition && DATA.nutrition.enabled
                ? `<button type="button" class="btn-small" data-apply-calibrator="${cal.deltaKcal}">
                    Apply ${cal.deltaKcal > 0 ? "+" : ""}${cal.deltaKcal} kcal/day (to ${(state.settings.calorieTarget || DATA.nutrition.dailyCalories) + cal.deltaKcal} kcal)
                  </button>`
                : ""
            }
            <div class="small-note">${escapeHtml(DATA.tracking.calibrator.waterNoiseNote || "")}</div>
          </div>`
        : "";

      parts.push(`
        <section class="card">
          <div class="card-title-row">
            <h2>Morning Weigh-Ins (${escapeHtml(unit)})</h2>
            <span class="badge badge-info">Block ${state.blockNumber}</span>
          </div>
          <p class="small-note">Weigh in under consistent morning conditions (after bathroom, before food/water). Weekly averages update automatically.</p>
          <div class="weigh-grid-wrap">
            <table class="weigh-table">
              <thead>
                <tr>
                  <th>Wk</th>
                  ${dayLabels.map((l) => `<th>${escapeHtml(l)}</th>`).join("")}
                  <th>Avg</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          ${calHtml}
        </section>`);
    }

    if (DATA.nutrition && DATA.nutrition.enabled) {
      const currentCal = state.settings.calorieTarget || DATA.nutrition.dailyCalories;
      parts.push(`
        <section class="card">
          <div class="card-title-row">
            <h2>Daily Calorie Target</h2>
            <span class="badge badge-accent tabular">${currentCal} kcal</span>
          </div>
          <p class="small-note">Synced with the Nutrition tab. Adjust directly or via the calibrator above.</p>
          <div class="inline-flex-row" style="margin-top:8px;">
            <input id="input-calorie-target" class="text-input tabular" type="number" inputmode="numeric" step="25" min="1000" max="8000" value="${currentCal}">
            <button id="btn-save-calories" type="button" class="btn-primary" style="flex:0 0 auto;">Save</button>
          </div>
        </section>`);
    }

    if (DATA.cardio && DATA.cardio.sessionsPerWeek > 0) {
      const weekObj = getWeekObj(state.activeWeekId);
      const bKey = `${state.blockNumber}:${weekObj.id}`;
      const doneArr = state.cardioLogs[bKey] || {};
      const checks = Array.from({ length: DATA.cardio.sessionsPerWeek }, (_, i) => {
        const checked = Boolean(doneArr[i]);
        return `
          <label class="habit-item">
            <input type="checkbox" ${checked ? "checked" : ""} data-cardio-idx="${i}">
            <span>Session ${i + 1}: ${escapeHtml(DATA.cardio.type)} · ${escapeHtml(DATA.cardio.duration)} (${escapeHtml(DATA.cardio.intensity)})</span>
          </label>`;
      }).join("");
      parts.push(`
        <section class="card">
          <h2>Cardio (${escapeHtml(weekObj.label)})</h2>
          <div class="habit-list">${checks}</div>
        </section>`);
    }

    if (DATA.tracking && Array.isArray(DATA.tracking.habits) && DATA.tracking.habits.length) {
      const iso = todayIso();
      const todayMap = state.habits[iso] || {};
      const doneCount = DATA.tracking.habits.filter((h) => todayMap[h.id]).length;
      const habitHtml = DATA.tracking.habits
        .map(
          (h) => `
          <label class="habit-item">
            <input type="checkbox" ${todayMap[h.id] ? "checked" : ""} data-habit-id="${escapeHtml(h.id)}">
            <span>${escapeHtml(h.label)}</span>
          </label>`
        )
        .join("");

      parts.push(`
        <section class="card">
          <div class="card-title-row">
            <h2>Daily Habits (${escapeHtml(iso)})</h2>
            <span class="badge badge-accent tabular">${doneCount}/${DATA.tracking.habits.length}</span>
          </div>
          <p class="small-note">Resets automatically each calendar day.</p>
          <div class="habit-list">${habitHtml}</div>
        </section>`);
    }

    container.innerHTML = parts.join("");
  }

  // ---------- Render: Progress & Blocks Tab ----------
  function estimateE1RM(weight, reps) {
    const w = Number(weight);
    const r = Number(reps);
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r <= 0) return 0;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  function getBenchmarkSeries(exId) {
    const pts = [];
    const variant = getVariant(exId);
    const dayObj = DATA.schedule.find((d) => d.exerciseIds.includes(exId));
    if (!dayObj) return pts;

    DATA.cycle.forEach((w) => {
      const logs = getExerciseSetLogs(state.blockNumber, w.id, dayObj.id, exId, variant);
      let bestE1rm = 0;
      let bestLabel = "";
      Object.values(logs).forEach((s) => {
        const e1 = estimateE1RM(s.weight, s.reps);
        if (e1 > bestE1rm) {
          bestE1rm = e1;
          bestLabel = `${formatNum(s.weight)}×${s.reps}`;
        }
      });
      if (bestE1rm > 0) {
        pts.push({ label: w.shortLabel, value: bestE1rm, detail: bestLabel });
      }
    });
    return pts;
  }

  function buildInlineSvgChart(points, unit) {
    const W = 320;
    const H = 130;
    const padL = 38;
    const padR = 14;
    const padT = 16;
    const padB = 26;

    if (!points.length) {
      return `<div class="muted" style="padding:14px 4px;text-align:center;">Log sets for this lift to see your weekly trend.</div>`;
    }

    const vals = points.map((p) => p.value);
    let minV = Math.min(...vals);
    let maxV = Math.max(...vals);
    if (minV === maxV) {
      minV = Math.max(0, minV - 5);
      maxV = maxV + 5;
    } else {
      const pad = (maxV - minV) * 0.15;
      minV = Math.max(0, minV - pad);
      maxV = maxV + pad;
    }

    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const coords = points.map((p, idx) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
      const y = padT + (1 - (p.value - minV) / (maxV - minV)) * plotH;
      return { ...p, x, y };
    });

    const polyline =
      coords.length > 1
        ? `<polyline fill="none" stroke="#10b981" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ")}"/>`
        : "";

    const dots = coords
      .map(
        (c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#10b981" stroke="#0b1120" stroke-width="2"/>
      <text x="${c.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="10">${escapeHtml(c.label)}</text>`
      )
      .join("");

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated 1RM trend chart">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#243354" stroke-dasharray="3 3"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#243354"/>
        <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" fill="#94a3b8" font-size="10">${formatNum(maxV)}</text>
        <text x="${padL - 5}" y="${padT + plotH + 3}" text-anchor="end" fill="#94a3b8" font-size="10">${formatNum(minV)}</text>
        ${polyline}
        ${dots}
      </svg>
      <div class="small-note tabular">Latest est. 1RM: <strong>${formatNum(points[points.length - 1].value)} ${escapeHtml(unit)}</strong> (best set ${escapeHtml(points[points.length - 1].detail)})</div>
    `;
  }

  function renderProgressTab() {
    const container = document.getElementById("tab-progress");
    const unit = getWeightUnit();
    const benchIds = (DATA.tracking && DATA.tracking.benchmarkLifts) || [];

    const benchHtml = benchIds.length
      ? benchIds
          .map((exId) => {
            const ex = DATA.exercises[exId];
            if (!ex) return "";
            const variantKey = getVariant(exId);
            const variantObj = ex[variantKey] || ex.primary;
            const pts = getBenchmarkSeries(exId);
            return `
            <div class="chart-wrap">
              <div class="card-title-row" style="margin-bottom:4px;">
                <strong>${escapeHtml(variantObj.name)}</strong>
                <span class="small-note" style="margin:0;">${variantKey === "backup" ? "Backup" : "Primary"}</span>
              </div>
              ${buildInlineSvgChart(pts, unit)}
            </div>`;
          })
          .join("")
      : `<p class="muted">No benchmark lifts configured in this plan.</p>`;

    const archivedHtml =
      state.archivedBlocks && state.archivedBlocks.length
        ? `<div class="small-note" style="margin-top:8px;">
            <strong>Completed blocks:</strong>
            ${state.archivedBlocks
              .map(
                (b) =>
                  `<div>Block ${b.blockNumber} · archived ${escapeHtml(b.archivedAt.slice(0, 10))} (${b.loggedSetsCount} logged sets)</div>`
              )
              .join("")}
          </div>`
        : `<p class="small-note">No archived blocks yet.</p>`;

    container.innerHTML = `
      <section class="card">
        <div class="card-title-row">
          <h2>Benchmark Check-Up</h2>
          <span class="badge badge-accent">Block ${state.blockNumber}</span>
        </div>
        <p class="small-note">Estimated 1RM trend (weight × (1 + reps / 30)) from your best logged set each week.</p>
        ${benchHtml}
      </section>

      <section class="card">
        <h2>Block Management</h2>
        <p class="small-note">Archives Block ${state.blockNumber}, increments to Block ${state.blockNumber + 1}, carries forward your last hard-week weights as starting hints, and keeps your machine notes, calorie target, and equipment settings.</p>
        <div class="btn-row" style="margin-top:10px;">
          <button id="btn-next-block" type="button" class="btn-primary">Finish &amp; Start Block ${state.blockNumber + 1}</button>
        </div>
        ${archivedHtml}
      </section>

      <section class="card">
        <h2>Backup, Restore &amp; Export</h2>
        <p class="small-note">Your logs stay strictly on this phone (localStorage). Export a JSON backup regularly — clearing Chrome site data deletes local logs.</p>
        <div class="btn-row" style="margin-top:10px;">
          <button id="btn-export-json" type="button" class="btn-secondary">Backup JSON</button>
          <button id="btn-export-csv" type="button" class="btn-secondary">Export CSV</button>
          <label class="btn-secondary" style="cursor:pointer;">
            Restore JSON
            <input id="input-restore-json" type="file" accept=".json,application/json" class="hidden">
          </label>
        </div>
        <div id="restore-feedback" class="small-note"></div>
      </section>
    `;
  }

  // ---------- Render: Nutrition Tab ----------
  function renderNutritionTab() {
    const container = document.getElementById("tab-nutrition");
    const nut = DATA.nutrition;
    if (!nut || !nut.enabled) {
      container.innerHTML = "";
      return;
    }

    const activeKcal = state.settings.calorieTarget || nut.dailyCalories;
    const baseKcal = nut.dailyCalories;
    const p = nut.macros.proteinG;
    const f = nut.macros.fatG;
    // If user adjusted calories via calibrator/editor, absorb delta cleanly into carbs (min 50 g)
    const c = Math.max(50, Math.round((activeKcal - p * 4 - f * 9) / 4));
    const verifiedKcal = p * 4 + c * 4 + f * 9;

    const mealsHtml = (nut.sampleMeals || [])
      .map(
        (m) => `
        <div class="meal-card">
          <h4>${escapeHtml(m.title)}</h4>
          <ul>${m.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>
          ${m.swapNote ? `<div class="small-note"><strong>Swap:</strong> ${escapeHtml(m.swapNote)}</div>` : ""}
          <div class="meal-macros">${m.proteinG}g P · ${m.carbsG}g C · ${m.fatG}g F · ${m.kcal} kcal</div>
        </div>`
      )
      .join("");

    const sampleSum = (nut.sampleMeals || []).reduce(
      (acc, m) => ({
        p: acc.p + (m.proteinG || 0),
        c: acc.c + (m.carbsG || 0),
        f: acc.f + (m.fatG || 0),
        kcal: acc.kcal + (m.kcal || 0)
      }),
      { p: 0, c: 0, f: 0, kcal: 0 }
    );

    const cheatHtml = nut.cheatSheet
      ? `<section class="card">
          <h2>${escapeHtml(nut.cheatSheet.title)}</h2>
          <p class="small-note">${escapeHtml(nut.cheatSheet.note || "")}</p>
          ${nut.cheatSheet.groups
            .map(
              (g) => `
            <div style="margin-top:10px;">
              <strong>${escapeHtml(g.label)}</strong>
              <ul class="cues-list">${g.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>
            </div>`
            )
            .join("")}
        </section>`
      : "";

    const suppHtml =
      nut.supplementGroups && nut.supplementGroups.length
        ? `<section class="card">
            <h2>Supplements</h2>
            ${nut.supplementGroups
              .map(
                (grp) => `
              <div style="margin-top:10px;">
                <span class="badge badge-info">${escapeHtml(grp.title)}</span>
                <div style="margin-top:6px;">
                  ${grp.items
                    .map(
                      (item) => `
                    <div class="supp-item">
                      <strong>${escapeHtml(item.name)}</strong> <span class="muted">(${escapeHtml(item.dose)})</span>
                      <div class="small-note">${escapeHtml(item.note)}</div>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>`
              )
              .join("")}
          </section>`
        : "";

    const autosHtml =
      DATA.meta.resolvedAutos && DATA.meta.resolvedAutos.length
        ? `<details class="accordion">
            <summary>Plan Assumptions &amp; Resolved Settings</summary>
            <div class="accordion-body">
              <ul class="cues-list" style="margin-top:10px;">
                ${DATA.meta.resolvedAutos
                  .map((a) => `<li><strong>${escapeHtml(a.key)}:</strong> ${escapeHtml(a.value)} — ${escapeHtml(a.reason)}</li>`)
                  .join("")}
              </ul>
            </div>
          </details>`
        : "";

    container.innerHTML = `
      <div class="banner banner-muted" role="note">${escapeHtml(DATA.meta.nonMedicalNotice)}</div>

      <section class="card">
        <div class="card-title-row">
          <h2>Daily Targets</h2>
          <span class="badge badge-accent">${escapeHtml(nut.mealsPerDay)} Meals / Day</span>
        </div>
        <div class="small-note">${escapeHtml(nut.dietaryPatternLabel)}${nut.foodRegion ? ` · ${escapeHtml(nut.foodRegion)}` : ""}</div>
        <div class="macro-grid">
          <div class="macro-tile"><strong>${activeKcal}</strong><span>kcal / day</span></div>
          <div class="macro-tile"><strong>${p} g</strong><span>Protein</span></div>
          <div class="macro-tile"><strong>${c} g</strong><span>Carbs</span></div>
          <div class="macro-tile"><strong>${f} g</strong><span>Fat</span></div>
        </div>
        <div class="small-note tabular">
          Macro math check: (${p}×4) + (${c}×4) + (${f}×9) = <strong>${verifiedKcal} kcal</strong>
          ${activeKcal !== baseKcal ? ` (adjusted ${activeKcal > baseKcal ? "+" : ""}${activeKcal - baseKcal} kcal from starting ${baseKcal} kcal via carbs)` : ""}.
        </div>
        <div class="small-note">
          <strong>${escapeHtml(nut.formula.name)}:</strong> BMR ${nut.formula.bmrKcal} × ${nut.formula.activityFactor} = ~${nut.formula.estimatedTdeeKcal} kcal maintenance
          ${nut.formula.dailySurplusOrDeficitKcal >= 0 ? "+" : ""}${nut.formula.dailySurplusOrDeficitKcal} kcal/day.
          ${escapeHtml(nut.formula.uncertaintyNote)}
        </div>
      </section>

      <section class="card">
        <h2>Sample Day (${nut.sampleMeals.length} Meals)</h2>
        ${mealsHtml}
        <div class="small-note tabular" style="margin-top:10px;">
          <strong>Sample Day Total:</strong> ${sampleSum.p}g P · ${sampleSum.c}g C · ${sampleSum.f}g F · ${sampleSum.kcal} kcal
        </div>
      </section>

      ${cheatHtml}
      ${suppHtml}
      ${autosHtml}
    `;
  }

  function renderActiveTab() {
    if (state.activeTab === "workout") renderWorkoutTab();
    else if (state.activeTab === "track") renderTrackTab();
    else if (state.activeTab === "progress") renderProgressTab();
    else if (state.activeTab === "nutrition") renderNutritionTab();
  }

  // ---------- Modals: Plate Calculator & Settings ----------
  function renderPlateCalcModal(initialTarget) {
    const body = document.getElementById("plate-calc-body");
    const unit = getWeightUnit();
    const bars = state.settings.bars || [];
    const defaultBar = bars[0] ? bars[0].id : "barbell";
    const defaultTarget = initialTarget != null ? initialTarget : 60;

    body.innerHTML = `
      <div class="field-row">
        <label for="pc-target">Target Total Weight (${escapeHtml(unit)})</label>
        <input id="pc-target" class="text-input tabular" type="number" inputmode="decimal" step="0.5" min="0" value="${formatNum(defaultTarget)}">
      </div>
      <div class="field-row">
        <label for="pc-bar">Bar / Sled</label>
        <select id="pc-bar" class="text-input">
          ${bars.map((b) => `<option value="${escapeHtml(b.id)}" ${b.id === defaultBar ? "selected" : ""}>${escapeHtml(b.label)} (${formatNum(b.weight)} ${escapeHtml(unit)})</option>`).join("")}
        </select>
      </div>
      <div id="pc-result" class="card" style="background:var(--surface-2);"></div>
      <div class="field-row">
        <label for="pc-plates">Available Plates (${escapeHtml(unit)}, comma-separated, saved automatically)</label>
        <input id="pc-plates" class="text-input tabular" type="text" value="${escapeHtml(state.settings.plates.join(", "))}">
      </div>
    `;

    function updatePlateResult() {
      const target = Number(document.getElementById("pc-target").value) || 0;
      const barId = document.getElementById("pc-bar").value;
      const barW = getBarWeightById(barId, state.settings);
      const calc = computePlateBreakdown(target, barW, state.settings.plates);
      const resEl = document.getElementById("pc-result");

      const pills = calc.perSide.length
        ? calc.perSide.map((p) => `<span class="plate-chip">${formatNum(p)} ${escapeHtml(unit)}</span>`).join("")
        : `<span class="muted">Bar only (${formatNum(barW)} ${escapeHtml(unit)})</span>`;

      const approxNote = calc.exact
        ? `<div class="small-note" style="color:#6ee7b7;">Exact match: ${formatNum(calc.loadedWeight)} ${escapeHtml(unit)}</div>`
        : `<div class="small-note" style="color:#fcd34d;">Not exact with your plates. Nearest loadable: <strong>${formatNum(calc.lower)} ${escapeHtml(unit)}</strong> or <strong>${formatNum(calc.higher)} ${escapeHtml(unit)}</strong></div>`;

      resEl.innerHTML = `
        <div style="margin-bottom:8px;"><strong>Load per side</strong> (for ${formatNum(calc.loadedWeight)} ${escapeHtml(unit)} total):</div>
        <div class="plate-pills">${pills}</div>
        ${approxNote}
      `;
    }

    document.getElementById("pc-target").addEventListener("input", updatePlateResult);
    document.getElementById("pc-bar").addEventListener("change", updatePlateResult);
    document.getElementById("pc-plates").addEventListener("change", (e) => {
      const parsed = e.target.value
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (parsed.length) {
        state.settings.plates = Array.from(new Set(parsed)).sort((a, b) => a - b);
        saveState();
        updatePlateResult();
      }
    });

    updatePlateResult();
    document.getElementById("modal-plate-calc").showModal();
  }

  function renderSettingsModal() {
    const body = document.getElementById("settings-body");
    const s = state.settings;
    const unit = getWeightUnit();

    const barFields = s.bars
      .map(
        (b, idx) => `
      <div class="inline-flex-row">
        <span class="small-note" style="margin:0;">${escapeHtml(b.label)}</span>
        <input class="text-input tabular" type="number" inputmode="decimal" step="0.5" min="0" value="${formatNum(b.weight)}" data-bar-idx="${idx}">
      </div>`
      )
      .join("");

    body.innerHTML = `
      <div class="field-row">
        <label>Unit System</label>
        <select id="set-unit" class="text-input">
          <option value="METRIC" ${s.unitSystem === "METRIC" ? "selected" : ""}>Metric (kg)</option>
          <option value="IMPERIAL" ${s.unitSystem === "IMPERIAL" ? "selected" : ""}>Imperial (lb)</option>
        </select>
      </div>
      <div class="field-row">
        <label>Bar Weights (${escapeHtml(unit)})</label>
        ${barFields}
      </div>
      <div class="field-row">
        <label for="set-plates">Plates Inventory (${escapeHtml(unit)}, comma-separated)</label>
        <input id="set-plates" class="text-input tabular" type="text" value="${escapeHtml(s.plates.join(", "))}">
      </div>
      <div class="inline-flex-row">
        <div class="field-row">
          <label for="set-db-low">DB Step (Low, ${escapeHtml(unit)})</label>
          <input id="set-db-low" class="text-input tabular" type="number" step="0.5" min="0.5" value="${formatNum(s.dumbbellStepLow)}">
        </div>
        <div class="field-row">
          <label for="set-db-max">Switch Above (${escapeHtml(unit)})</label>
          <input id="set-db-max" class="text-input tabular" type="number" step="1" min="0" value="${formatNum(s.dumbbellStepLowMax)}">
        </div>
      </div>
      <div class="inline-flex-row">
        <div class="field-row">
          <label for="set-db-high">DB Step (High, ${escapeHtml(unit)})</label>
          <input id="set-db-high" class="text-input tabular" type="number" step="0.5" min="0.5" value="${formatNum(s.dumbbellStepHigh)}">
        </div>
        <div class="field-row">
          <label for="set-stack">Machine Stack Step (${escapeHtml(unit)})</label>
          <input id="set-stack" class="text-input tabular" type="number" step="0.5" min="0.5" value="${formatNum(s.machineStackStep)}">
        </div>
      </div>
      <div class="btn-row">
        <button id="btn-save-settings" type="button" class="btn-primary">Save Settings</button>
        <button id="btn-reset-equip" type="button" class="btn-secondary">Reset Defaults</button>
      </div>
    `;

    document.getElementById("btn-save-settings").addEventListener("click", () => {
      const unitSys = document.getElementById("set-unit").value;
      state.settings.unitSystem = unitSys;
      state.settings.weightUnit = unitSys === "IMPERIAL" ? "lb" : "kg";
      body.querySelectorAll("[data-bar-idx]").forEach((inp) => {
        const idx = Number(inp.dataset.barIdx);
        const val = Number(inp.value);
        if (Number.isFinite(val) && val >= 0) state.settings.bars[idx].weight = val;
      });
      const plates = document
        .getElementById("set-plates")
        .value.split(",")
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (plates.length) state.settings.plates = Array.from(new Set(plates)).sort((a, b) => a - b);

      const dbLow = Number(document.getElementById("set-db-low").value);
      const dbMax = Number(document.getElementById("set-db-max").value);
      const dbHigh = Number(document.getElementById("set-db-high").value);
      const stack = Number(document.getElementById("set-stack").value);
      if (dbLow > 0) state.settings.dumbbellStepLow = dbLow;
      if (dbMax >= 0) state.settings.dumbbellStepLowMax = dbMax;
      if (dbHigh > 0) state.settings.dumbbellStepHigh = dbHigh;
      if (stack > 0) state.settings.machineStackStep = stack;

      saveState();
      document.getElementById("modal-settings").close();
      renderActiveTab();
    });

    document.getElementById("btn-reset-equip").addEventListener("click", () => {
      state.settings.unitSystem = DATA.meta.unitSystem || "METRIC";
      state.settings.weightUnit = DATA.meta.weightUnit || "kg";
      state.settings.bars = deepClone(DATA.equipment.bars);
      state.settings.plates = deepClone(DATA.equipment.plates);
      state.settings.dumbbellStepLow = DATA.equipment.dumbbellStepLow;
      state.settings.dumbbellStepLowMax = DATA.equipment.dumbbellStepLowMax;
      state.settings.dumbbellStepHigh = DATA.equipment.dumbbellStepHigh;
      state.settings.machineStackStep = DATA.equipment.machineStackStep;
      saveState();
      renderSettingsModal();
    });

    document.getElementById("modal-settings").showModal();
  }

  // ---------- Block Advancement, Backup, Validated Restore, CSV ----------
  function finishAndStartNextBlock() {
    if (!window.confirm(`Archive Block ${state.blockNumber} and start Block ${state.blockNumber + 1}?`)) return;

    const currentBlockKey = String(state.blockNumber);
    const currentLogs = state.logs[currentBlockKey] || {};
    let loggedSetsCount = 0;
    const carryOver = {};

    // Collect last non-deload weights per exercise & variant
    const hardWeeks = DATA.cycle.filter((w) => w.type !== "deload").reverse();
    DATA.schedule.forEach((day) => {
      day.exerciseIds.forEach((exId) => {
        ["primary", "backup"].forEach((variant) => {
          for (const w of hardWeeks) {
            const sets = getExerciseSetLogs(state.blockNumber, w.id, day.id, exId, variant);
            const entries = Object.keys(sets)
              .map((k) => ({ idx: Number(k), weight: sets[k].weight, reps: sets[k].reps }))
              .filter((e) => e.weight !== "" || e.reps !== "")
              .sort((a, b) => a.idx - b.idx);
            if (entries.length) {
              carryOver[`${exId}:${variant}`] = entries;
              break;
            }
          }
        });
      });
    });

    Object.values(currentLogs).forEach((wObj) =>
      Object.values(wObj).forEach((dObj) =>
        Object.values(dObj).forEach((eObj) =>
          Object.values(eObj).forEach((vObj) => {
            loggedSetsCount += Object.values(vObj).filter((s) => s.weight !== "" || s.reps !== "").length;
          })
        )
      )
    );

    state.archivedBlocks.push({
      blockNumber: state.blockNumber,
      archivedAt: new Date().toISOString(),
      loggedSetsCount,
      logs: deepClone(currentLogs),
      weighIns: deepClone(state.weighIns[currentBlockKey] || {})
    });

    state.carryOverHints = { ...state.carryOverHints, ...carryOver };
    state.blockNumber += 1;
    state.activeWeekId = DATA.cycle[0].id;
    state.activeDayId = DATA.schedule[0].id;
    saveState();
    updateHeader();
    renderActiveTab();
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJsonBackup() {
    state.lastBackupAt = new Date().toISOString();
    saveState();
    const banner = document.getElementById("backup-reminder-banner");
    if (banner) banner.classList.add("hidden");
    const slug = (DATA.meta.shortName || "liftlog").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadFile(`${slug}-backup-${todayIso()}.json`, JSON.stringify(state, null, 2), "application/json");
  }

  function csvCell(val) {
    const str = String(val == null ? "" : val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  function exportCsvLogs() {
    const rows = [["Block", "Week", "Day", "Exercise", "Variant", "Set", "Weight", "Unit", "Reps", "Done"]];
    const unit = getWeightUnit();

    Object.keys(state.logs)
      .sort((a, b) => Number(a) - Number(b))
      .forEach((bNum) => {
        const bObj = state.logs[bNum] || {};
        DATA.cycle.forEach((w) => {
          const wObj = bObj[w.id] || {};
          DATA.schedule.forEach((d) => {
            const dObj = wObj[d.id] || {};
            d.exerciseIds.forEach((exId) => {
              const ex = DATA.exercises[exId];
              const eObj = dObj[exId] || {};
              ["primary", "backup"].forEach((variant) => {
                const vObj = eObj[variant] || {};
                Object.keys(vObj)
                  .sort((a, b) => Number(a) - Number(b))
                  .forEach((sIdx) => {
                    const s = vObj[sIdx];
                    if (s.weight === "" && s.reps === "" && !s.done) return;
                    const name = ex && ex[variant] ? ex[variant].name : exId;
                    rows.push([
                      bNum,
                      w.label,
                      d.label,
                      name,
                      variant,
                      Number(sIdx) + 1,
                      s.weight,
                      unit,
                      s.reps,
                      s.done ? "Yes" : "No"
                    ]);
                  });
              });
            });
          });
        });
      });

    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const slug = (DATA.meta.shortName || "liftlog").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadFile(`${slug}-logs-${todayIso()}.csv`, csv, "text/csv;charset=utf-8");
  }

  function validateRestorePayload(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return "Backup file must be a JSON object.";
    }
    if (typeof obj.schemaVersion !== "number" || !Number.isInteger(obj.schemaVersion) || obj.schemaVersion < 1) {
      return "Missing or invalid schemaVersion.";
    }
    if (obj.schemaVersion > STATE_SCHEMA_VERSION) {
      return `Backup schema v${obj.schemaVersion} is newer than this app (v${STATE_SCHEMA_VERSION}).`;
    }
    if (typeof obj.blockNumber !== "number" || obj.blockNumber < 1 || obj.blockNumber > 1000) {
      return "Invalid blockNumber range.";
    }
    if (!obj.settings || typeof obj.settings !== "object") {
      return "Missing settings object.";
    }
    if (obj.settings.calorieTarget != null) {
      const cal = Number(obj.settings.calorieTarget);
      if (!Number.isFinite(cal) || cal < 500 || cal > 15000) {
        return "Invalid calorieTarget value in backup.";
      }
    }
    if (!obj.logs || typeof obj.logs !== "object" || Array.isArray(obj.logs)) {
      return "Invalid logs structure.";
    }
    // Check that exercises referenced in active logs are strings/valid objects
    for (const bKey of Object.keys(obj.logs)) {
      if (!obj.logs[bKey] || typeof obj.logs[bKey] !== "object") return "Corrupt block log entry.";
    }
    return null;
  }

  function handleRestoreFile(file) {
    const feedback = document.getElementById("restore-feedback");
    if (!file) return;
    if (file.size > MAX_RESTORE_BYTES) {
      if (feedback) feedback.textContent = "Restore failed: file exceeds 2 MB safety limit.";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const snapshot = deepClone(state);
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const err = validateRestorePayload(parsed);
        if (err) {
          if (feedback) feedback.textContent = `Restore rejected: ${err}`;
          return;
        }
        const migrated = migrate(parsed);
        if (!migrated.ok) {
          if (feedback) feedback.textContent = `Restore rejected: ${migrated.error}`;
          return;
        }
        state = migrated.state;
        saveState();
        if (!storageAvailable) throw new Error("Failed writing restored state to storage.");
        updateHeader();
        renderNav();
        renderActiveTab();
        if (feedback) feedback.textContent = "Backup restored cleanly.";
      } catch (e) {
        state = snapshot;
        saveState();
        if (feedback) feedback.textContent = `Restore failed (rolled back): ${e.message || "Invalid JSON"}`;
      }
    };
    reader.onerror = () => {
      if (feedback) feedback.textContent = "Could not read selected file.";
    };
    reader.readAsText(file);
  }

  // ---------- Event Delegation ----------
  function wireEvents() {
    // Bottom nav
    document.getElementById("bottom-nav").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tab]");
      if (btn) switchTab(btn.dataset.tab);
    });

    // Header utilities
    document.getElementById("btn-stopwatch").addEventListener("click", toggleStopwatch);
    document.getElementById("btn-stopwatch-reset").addEventListener("click", resetStopwatch);
    document.getElementById("btn-wakelock").addEventListener("click", toggleWakeLock);
    document.getElementById("btn-plate-calc").addEventListener("click", () => renderPlateCalcModal());
    document.getElementById("btn-settings").addEventListener("click", renderSettingsModal);

    // Rest timer controls
    document.getElementById("btn-rest-minus").addEventListener("click", () => adjustRestTimer(-15));
    document.getElementById("btn-rest-plus").addEventListener("click", () => adjustRestTimer(15));
    document.getElementById("btn-rest-toggle").addEventListener("click", toggleRestTimer);
    document.getElementById("btn-rest-close").addEventListener("click", closeRestTimer);
    document.getElementById("chk-rest-autostart").addEventListener("change", (e) => {
      state.settings.restAutoStart = e.target.checked;
      saveState();
    });
    document.getElementById("rest-presets-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rest-preset]");
      if (btn) startRestTimer(Number(btn.dataset.restPreset), "Rest");
    });

    // Banners
    document.getElementById("btn-dismiss-notice").addEventListener("click", () => {
      state.firstLaunchDismissed = true;
      saveState();
      document.getElementById("first-launch-notice").classList.add("hidden");
    });
    document.getElementById("btn-quick-backup").addEventListener("click", exportJsonBackup);
    document.getElementById("btn-dismiss-backup").addEventListener("click", () => {
      state.backupReminderDismissedAt = new Date().toISOString();
      saveState();
      document.getElementById("backup-reminder-banner").classList.add("hidden");
    });

    // Close modals
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dlg = document.getElementById(btn.dataset.closeModal);
        if (dlg) dlg.close();
      });
    });

    // Workout tab interactions
    const workoutEl = document.getElementById("tab-workout");
    workoutEl.addEventListener("click", (e) => {
      const wBtn = e.target.closest("[data-select-week]");
      if (wBtn) {
        state.activeWeekId = wBtn.dataset.selectWeek;
        saveState();
        renderWorkoutTab();
        return;
      }

      const dBtn = e.target.closest("[data-select-day]");
      if (dBtn) {
        state.activeDayId = dBtn.dataset.selectDay;
        saveState();
        renderWorkoutTab();
        return;
      }

      const varBtn = e.target.closest("[data-toggle-variant]");
      if (varBtn) {
        const exId = varBtn.dataset.toggleVariant;
        state.activeVariants[exId] = getVariant(exId) === "backup" ? "primary" : "backup";
        saveState();
        renderWorkoutTab();
        return;
      }

      const restBtn = e.target.closest("[data-start-rest]");
      if (restBtn) {
        startRestTimer(Number(restBtn.dataset.startRest), restBtn.dataset.restLabel);
        return;
      }

      const fillBtn = e.target.closest("[data-fill-prev]");
      if (fillBtn) {
        const exId = fillBtn.dataset.fillPrev;
        const ex = DATA.exercises[exId];
        const weekObj = getWeekObj(state.activeWeekId);
        const variantKey = getVariant(exId);
        const variantObj = ex[variantKey] || ex.primary;
        const prev = getPrevWeekRecord(state.activeWeekId, state.activeDayId, exId, variantKey);
        if (!prev) return;
        const setCount = getSetCountForWeek(ex, weekObj);
        for (let i = 0; i < setCount; i += 1) {
          const src = prev.entries[i] || prev.entries[prev.entries.length - 1];
          if (!src) continue;
          let wVal = src.weight;
          if (weekObj.type === "deload" && Number(wVal) > 0) {
            wVal = roundToLoadable(Number(wVal) * (weekObj.loadMultiplier || 0.85), variantObj, state.settings);
          }
          setExerciseSetLog(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey, i, {
            weight: wVal === "" ? "" : formatNum(wVal),
            reps: src.reps
          });
        }
        renderWorkoutTab();
        return;
      }

      const setBtn = e.target.closest("[data-toggle-set]");
      if (setBtn) {
        unlockAudio();
        const exId = setBtn.dataset.toggleSet;
        const setIdx = Number(setBtn.dataset.set);
        const variantKey = getVariant(exId);
        const ex = DATA.exercises[exId];
        const logs = getExerciseSetLogs(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey);
        const nextDone = !(logs[setIdx] && logs[setIdx].done);
        setExerciseSetLog(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey, setIdx, {
          done: nextDone
        });
        if (nextDone && state.settings.restAutoStart && ex) {
          const variantObj = ex[variantKey] || ex.primary;
          startRestTimer(ex.restSec, variantObj.name);
        }
        renderWorkoutTab();
      }
    });

    workoutEl.addEventListener("input", (e) => {
      const inp = e.target.closest("[data-log-field]");
      if (inp) {
        const exId = inp.dataset.ex;
        const setIdx = Number(inp.dataset.set);
        const field = inp.dataset.logField;
        const val = inp.value;
        const variantKey = getVariant(exId);
        const ex = DATA.exercises[exId];
        const weekObj = getWeekObj(state.activeWeekId);
        const setCount = getSetCountForWeek(ex, weekObj);

        setExerciseSetLog(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey, setIdx, {
          [field]: val
        });

        // Straight-weight Set 1 auto-fill into empty later sets (plan-driven rule)
        const rule = DATA.progression[ex.progressionRule];
        if (field === "weight" && setIdx === 0 && rule && rule.straightWeightAutoFill && val !== "") {
          const curLogs = getExerciseSetLogs(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey);
          for (let i = 1; i < setCount; i += 1) {
            if (!curLogs[i] || curLogs[i].weight === "") {
              setExerciseSetLog(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey, i, {
                weight: val
              });
              const sibling = workoutEl.querySelector(
                `[data-log-field="weight"][data-ex="${exId}"][data-set="${i}"]`
              );
              if (sibling) sibling.value = val;
            }
          }
        }

        // Live nudge refresh without losing input focus
        const updatedLogs = getExerciseSetLogs(state.blockNumber, state.activeWeekId, state.activeDayId, exId, variantKey);
        const nudge = evaluateNudge(ex, ex[variantKey] || ex.primary, weekObj, state.activeDayId, setCount, updatedLogs);
        const nudgeEl = workoutEl.querySelector(`[data-nudge="${exId}"]`);
        if (nudgeEl) {
          if (nudge) {
            nudgeEl.textContent = nudge.text;
            nudgeEl.className = `nudge-box ${nudge.tone === "up" ? "nudge-up" : nudge.tone === "warn" ? "nudge-warn" : ""}`;
          } else {
            nudgeEl.className = "nudge-box hidden";
          }
        }
        return;
      }

      const noteInp = e.target.closest("[data-machine-note]");
      if (noteInp) {
        const exId = noteInp.dataset.machineNote;
        setMachineNote(exId, getVariant(exId), noteInp.value);
      }
    });

    // Track tab interactions
    const trackEl = document.getElementById("tab-track");
    trackEl.addEventListener("change", (e) => {
      const wInp = e.target.closest("[data-weigh-week]");
      if (wInp) {
        const bKey = String(state.blockNumber);
        const wId = wInp.dataset.weighWeek;
        const slot = wInp.dataset.weighSlot;
        if (!state.weighIns[bKey]) state.weighIns[bKey] = {};
        if (!state.weighIns[bKey][wId]) state.weighIns[bKey][wId] = {};
        state.weighIns[bKey][wId][slot] = wInp.value === "" ? "" : Number(wInp.value);
        saveState();
        renderTrackTab();
        return;
      }

      const hChk = e.target.closest("[data-habit-id]");
      if (hChk) {
        const iso = todayIso();
        if (!state.habits[iso]) state.habits[iso] = {};
        state.habits[iso][hChk.dataset.habitId] = hChk.checked;
        saveState();
        renderTrackTab();
        return;
      }

      const cChk = e.target.closest("[data-cardio-idx]");
      if (cChk) {
        const bKey = `${state.blockNumber}:${state.activeWeekId}`;
        if (!state.cardioLogs[bKey]) state.cardioLogs[bKey] = {};
        state.cardioLogs[bKey][cChk.dataset.cardioIdx] = cChk.checked;
        saveState();
      }
    });

    trackEl.addEventListener("click", (e) => {
      const applyBtn = e.target.closest("[data-apply-calibrator]");
      if (applyBtn) {
        const delta = Number(applyBtn.dataset.applyCalibrator);
        const cur = state.settings.calorieTarget || DATA.nutrition.dailyCalories;
        const next = Math.max(1000, cur + delta);
        state.settings.calorieTarget = next;
        state.calibratorHistory.push({
          at: new Date().toISOString(),
          block: state.blockNumber,
          fromKcal: cur,
          toKcal: next,
          deltaKcal: delta
        });
        saveState();
        renderTrackTab();
        return;
      }

      if (e.target.id === "btn-save-calories") {
        const val = Number(document.getElementById("input-calorie-target").value);
        if (Number.isFinite(val) && val >= 1000 && val <= 10000) {
          state.settings.calorieTarget = Math.round(val);
          saveState();
          renderTrackTab();
        }
      }
    });

    // Progress tab interactions
    const progEl = document.getElementById("tab-progress");
    progEl.addEventListener("click", (e) => {
      if (e.target.id === "btn-next-block") finishAndStartNextBlock();
      else if (e.target.id === "btn-export-json") exportJsonBackup();
      else if (e.target.id === "btn-export-csv") exportCsvLogs();
    });
    progEl.addEventListener("change", (e) => {
      if (e.target.id === "input-restore-json" && e.target.files && e.target.files[0]) {
        handleRestoreFile(e.target.files[0]);
        e.target.value = "";
      }
    });
  }

  // ---------- Header, Offline, Install, Persistence & SW ----------
  function updateHeader() {
    document.title = DATA.meta.appName || "Workout Tracker";
    document.getElementById("app-title").textContent = DATA.meta.appName || "Tracker";
    document.getElementById("block-badge").textContent = `Block ${state.blockNumber}`;

    const presets = getUniqueRestPresets();
    document.getElementById("rest-presets-list").innerHTML = presets
      .map((sec) => `<button type="button" class="preset-btn" data-rest-preset="${sec}">${sec}s</button>`)
      .join("");
    document.getElementById("chk-rest-autostart").checked = Boolean(state.settings.restAutoStart);
  }

  function updateOnlineStatus() {
    const el = document.getElementById("offline-indicator");
    if (!el) return;
    const online = navigator.onLine;
    el.textContent = online ? "Online" : "Offline";
    el.classList.toggle("is-offline", !online);
  }

  function checkBanners() {
    if (!state.firstLaunchDismissed && DATA.meta.nonMedicalNotice) {
      document.getElementById("first-launch-text").textContent = DATA.meta.nonMedicalNotice;
      document.getElementById("first-launch-notice").classList.remove("hidden");
    }

    const remindDays = Number(DATA.meta.backupReminderDays || 7);
    const hasLogs = Object.keys(state.logs || {}).length > 0;
    if (hasLogs && remindDays > 0) {
      const refIso = state.lastBackupAt || state.backupReminderDismissedAt;
      const daysSince = refIso ? (Date.now() - new Date(refIso).getTime()) / 86400000 : remindDays + 1;
      if (daysSince >= remindDays) {
        document.getElementById("backup-reminder-text").textContent =
          `It's been ${Math.floor(daysSince)}+ days since your last JSON backup. Export a copy so browser clears can't erase your logs.`;
        document.getElementById("backup-reminder-banner").classList.remove("hidden");
      }
    }
  }

  // Install prompt handling
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById("btn-install");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (!isStandalone && installBtn) {
      installBtn.classList.remove("hidden");
    }
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (_) {
        // Ignore
      }
      deferredInstallPrompt = null;
      installBtn.classList.add("hidden");
    });
  }

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.classList.add("hidden");
  });

  // Service Worker registration & update banner
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });

        function showUpdateBanner(worker) {
          const banner = document.getElementById("sw-update-banner");
          const reloadBtn = document.getElementById("btn-sw-reload");
          if (!banner || !reloadBtn) return;
          banner.classList.remove("hidden");
          reloadBtn.onclick = () => {
            if (worker) worker.postMessage({ type: "SKIP_WAITING" });
            else window.location.reload();
          };
        }

        if (reg.waiting) showUpdateBanner(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              showUpdateBanner(newWorker);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration error (e.g., file:// preview)
      });
  }

  // ---------- Boot ----------
  loadState();
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
  updateHeader();
  updateOnlineStatus();
  updateWakeLockUI();
  updateStopwatchUI();
  renderNav();
  renderActiveTab();
  checkBanners();
  wireEvents();
  registerServiceWorker();

  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
})();
