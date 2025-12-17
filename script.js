// Spinning Wheel App Logic

// DOM Elements
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const resetBtn = document.getElementById('resetBtn');
const repeatToggle = document.getElementById('repeatToggle');
const manageBtn = document.getElementById('manageBtn');
const nameModal = document.getElementById('nameModal');
const closeModal = document.getElementById('closeModal');
const namesInput = document.getElementById('namesInput');
const saveNamesBtn = document.getElementById('saveNamesBtn');
const winnerDisplay = document.getElementById('winnerName');
const celebrationOverlay = document.getElementById('celebration');

// State
let names = [];
let selectedNames = []; // Usage depends on mode (inactive list)
let history = []; // Full history of winners
let isSpinning = false;
let startAngle = 0;
let arc = 0;
let spinTimeout = null;
let spinAngleStart = 10;
let spinTime = 0;
let spinTimeTotal = 0;

// Constants
const COLORS = [
    '#FF6584', '#6C63FF', '#4ECDC4', '#FFD93D', '#FF8B94',
    '#845EC2', '#D65DB1', '#FF9671', '#FFC75F', '#F9F871'
];

// Sound Simulation (Simple Oscillator)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTick() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.1);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

function playWin() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    // Simple victory fanfare simulation
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.1);
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.1 + 0.3);

        osc.start(audioCtx.currentTime + i * 0.1);
        osc.stop(audioCtx.currentTime + i * 0.1 + 0.3);
    });
}


// State Synchronization
let isUpdating = false;

// Load State from API
async function loadState() {
    try {
        const response = await fetch('/api/state');
        if (!response.ok) throw new Error('Failed to fetch state');

        const data = await response.json();

        // Only update local state if new data is different to avoid glitches
        // SimpleJSON stringify comparison for now
        const currentData = { names, selectedNames, history, allowRepeat: repeatToggle.checked };
        const newState = {
            names: data.names,
            selectedNames: data.selectedNames,
            history: data.history,
            allowRepeat: data.allowRepeat
        };

        if (JSON.stringify(currentData) !== JSON.stringify(newState)) {
            names = data.names || [];
            selectedNames = data.selectedNames || [];
            history = data.history || [];
            repeatToggle.checked = data.allowRepeat || false;

            updateUI();

            // Only redraw if not spinning to prevent animation glitch
            if (!isSpinning) {
                drawWheel();
            }
            renderHistory();
        }
    } catch (err) {
        console.error("Error loading state:", err);
    }
}

async function saveState() {
    if (isUpdating) return;
    isUpdating = true;

    try {
        await fetch('/api/state', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                names,
                selectedNames,
                history,
                allowRepeat: repeatToggle.checked
            })
        });
    } catch (err) {
        console.error("Error saving state:", err);
    } finally {
        isUpdating = false;
    }
}

// Get active names based on mode
function getActiveNames() {
    if (repeatToggle.checked) {
        return names;
    } else {
        return names.filter(n => !selectedNames.includes(n));
    }
}

// Initial Setup & Polling
loadState().then(() => {
    // Start polling after initial load
    setInterval(loadState, 3000); // Check every 3 seconds
});

// Note: Canvas dimensions are 800x800 in HTML (updated)
const centerX = 400;
const centerY = 400;
const outsideRadius = 380;
const textRadius = 300;
const insideRadius = 80;

function drawWheel() {
    const activeNames = getActiveNames();

    // If no names left in non-repeat mode
    if (activeNames.length === 0) {
        ctx.clearRect(0, 0, 800, 800);
        ctx.font = 'bold 40px Outfit';
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.fillText("No names left!", centerX, centerY);
        return;
    }

    arc = Math.PI * 2 / activeNames.length;

    // Clear canvas
    ctx.clearRect(0, 0, 800, 800);

    // Draw slices
    ctx.strokeStyle = "rgba(0,0,0,0)";
    ctx.lineWidth = 0;

    for (let i = 0; i < activeNames.length; i++) {
        const angle = startAngle + i * arc;
        ctx.fillStyle = COLORS[i % COLORS.length];

        ctx.beginPath();
        ctx.arc(centerX, centerY, outsideRadius, angle, angle + arc, false);
        ctx.arc(centerX, centerY, insideRadius, angle + arc, angle, true);
        ctx.stroke();
        ctx.fill();

        ctx.save();
        ctx.shadowOffsetX = -1;
        ctx.shadowOffsetY = -1;
        ctx.shadowBlur = 0;
        ctx.shadowColor = "rgb(220,220,220)";
        ctx.fillStyle = "white";

        // Draw Text
        ctx.translate(centerX + Math.cos(angle + arc / 2) * textRadius,
            centerY + Math.sin(angle + arc / 2) * textRadius);
        ctx.rotate(angle + arc / 2 + Math.PI); // Rotate text to point inward
        const text = activeNames[i];
        ctx.font = 'bold 24px Outfit';
        ctx.textAlign = 'center';
        ctx.fillText(text, 0, 0); // Recentered text logic
        ctx.restore();
    }
}

// Ensure initial draw happens
drawWheel();

function spin() {
    const activeNames = getActiveNames();
    if (activeNames.length === 0) {
        alert("No names left to spin! Reset the wheel or add more names.");
        return;
    }

    isSpinning = true;
    spinBtn.disabled = true;
    spinBtn.style.opacity = 0.5;

    spinAngleStart = Math.random() * 10 + 10;
    spinTime = 0;
    spinTimeTotal = Math.random() * 3000 + 4000; // 4 to 7 seconds
    rotateWheel();
}

let lastIndex = -1;

function rotateWheel() {
    spinTime += 30;
    if (spinTime >= spinTimeTotal) {
        stopRotateWheel();
        return;
    }
    const spinAngle = spinAngleStart - easeOut(spinTime, 0, spinAngleStart, spinTimeTotal);
    startAngle += (spinAngle * Math.PI / 180);
    drawWheel();

    // Calculate current index for tick sound
    const activeNames = getActiveNames();
    const activeNamesCount = activeNames.length;
    const degrees = startAngle * 180 / Math.PI + 90;
    const arcd = arc * 180 / Math.PI;
    const index = Math.floor((360 - degrees % 360) / arcd);

    if (activeNamesCount > 0 && index !== lastIndex) {
        playTick();
        lastIndex = index;
    }

    spinTimeout = requestAnimationFrame(rotateWheel);
}

function stopRotateWheel() {
    isSpinning = false;
    spinBtn.disabled = false;
    spinBtn.style.opacity = 1;

    const activeNames = getActiveNames();
    const degrees = startAngle * 180 / Math.PI + 90;
    const arcd = arc * 180 / Math.PI;
    const index = Math.floor((360 - degrees % 360) / arcd);

    ctx.save();
    ctx.font = 'bold 30px Outfit';
    const text = activeNames[index];
    playWin();

    // Update History
    history.unshift({ name: text, timestamp: new Date().toLocaleTimeString() });

    // Show celebration
    showCelebration(text);

    // Update state
    if (!repeatToggle.checked) {
        selectedNames.push(text);
    }

    saveState();
    updateUI();
    renderHistory();

    ctx.restore();
}

function showCelebration(name) {
    if (window.confetti) {
        confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 }
        });
    }

    winnerDisplay.textContent = name;
    celebrationOverlay.classList.remove('hidden');

    // Auto hide after 3 seconds
    setTimeout(() => {
        celebrationOverlay.classList.add('hidden');
        if (!repeatToggle.checked) {
            // Now redraw to remove the name
            drawWheel();
        }
    }, 3000);
}

function easeOut(t, b, c, d) {
    const ts = (t /= d) * t;
    const tc = ts * t;
    return b + c * (tc + -3 * ts + 3 * t);
}

function updateUI() {
    // Update inputs
    namesInput.value = names.join('\n');

    // Show/Hide Reset Button based on mode and selected count
    const hasSelected = selectedNames.length > 0;

    if (!repeatToggle.checked && hasSelected) {
        resetBtn.classList.remove('hidden');
        document.getElementById('inactiveContainer').classList.remove('hidden');
    } else {
        resetBtn.classList.add('hidden');
        document.getElementById('inactiveContainer').classList.add('hidden');
    }

    renderInactiveList();
}

function renderHistory() {
    const list = document.getElementById('historyList');
    if (!list) return; // Guard clause

    list.innerHTML = '';
    history.forEach((item) => {
        const li = document.createElement('li');

        const nameSpan = document.createElement('span');
        nameSpan.textContent = item.name;
        nameSpan.style.fontWeight = 'bold';

        const timeSpan = document.createElement('span');
        timeSpan.textContent = item.timestamp;
        timeSpan.className = 'timestamp';

        li.appendChild(nameSpan);
        li.appendChild(timeSpan);
        list.appendChild(li);
    });
}

// Ensure clear history button works
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => {
        if (confirm("Clear selection history?")) {
            history = [];
            saveState();
            renderHistory();
        }
    });
}

function renderInactiveList() {
    const container = document.getElementById('inactiveList');
    container.innerHTML = '';

    selectedNames.forEach(name => {
        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.textContent = name;
        chip.title = "Click to restore";
        chip.onclick = () => restoreUser(name);
        container.appendChild(chip);
    });
}

function restoreUser(name) {
    selectedNames = selectedNames.filter(n => n !== name);
    saveState();
    updateUI();
    drawWheel();
    // Play a small sound or feedback
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

// Event Listeners (Basic)
manageBtn.addEventListener('click', () => {
    nameModal.classList.remove('hidden');
});

closeModal.addEventListener('click', () => {
    nameModal.classList.add('hidden');
});

saveNamesBtn.addEventListener('click', () => {
    const rawInput = namesInput.value;
    names = rawInput.split('\n').map(n => n.trim()).filter(n => n !== '');
    // Reset selected when names change to simplify logic, or we could filter
    selectedNames = [];
    saveState();
    updateUI();
    drawWheel();
    nameModal.classList.add('hidden');
});

repeatToggle.addEventListener('change', () => {
    saveState();
    updateUI();
    drawWheel();
});

resetBtn.addEventListener('click', () => {
    if (confirm("Reset the wheel? This will clear all previously selected names.")) {
        selectedNames = [];
        saveState();
        updateUI();
        drawWheel();
    }
});

spinBtn.addEventListener('click', () => {
    if (isSpinning) return;
    spin();
});
