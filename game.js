// Game variables
let score = 0;
let level = 1;
let timeLeft = 60;
let gameActive = false;
let gamePaused = false;
let handDetected = false;
let timerInterval = null;

// Canvas and context
const videoElement = document.getElementById('video');
const canvasElement = document.getElementById('output-canvas');
const gameCanvas = document.getElementById('game-canvas');
const canvasCtx = canvasElement.getContext('2d');
const gameCtx = gameCanvas.getContext('2d');

// UI elements
const scoreElement = document.getElementById('score');
const timerElement = document.getElementById('timer');
const levelElement = document.getElementById('level');
const statusElement = document.getElementById('status');
const handStatusElement = document.getElementById('handStatus');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');

// Player object (controlled by hand)
let player = {
    x: 400,
    y: 300,
    radius: 25,
    color: '#4299e1',
    targetX: 400,
    targetY: 300
};

// Game objects
let stars = [];
let bombs = [];

// MediaPipe Hands setup
const hands = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults(onResults);

// Camera setup
const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({ image: videoElement });
    },
    width: 800,
    height: 600
});

// Initialize
function init() {
    // Set canvas sizes
    gameCanvas.width = 800;
    gameCanvas.height = 600;
    canvasElement.width = 800;
    canvasElement.height = 600;

    // Start camera
    camera.start();

    // Event listeners
    startBtn.addEventListener('click', startGame);
    pauseBtn.addEventListener('click', togglePause);
    restartBtn.addEventListener('click', resetGame);

    // Initial draw
    drawGame();
}

// Handle hand detection results
function onResults(results) {
    // Clear output canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        handDetected = true;
        handStatusElement.textContent = '🖐️ ¡Mano detectada!';
        handStatusElement.style.color = '#48bb78';

        for (const landmarks of results.multiHandLandmarks) {
            // Draw hand landmarks
            drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
                color: '#00FF00',
                lineWidth: 3
            });
            drawLandmarks(canvasCtx, landmarks, {
                color: '#FF0000',
                lineWidth: 1,
                radius: 3
            });

            // Get index finger tip position (landmark 8)
            const indexTip = landmarks[8];

            // Convert normalized coordinates to canvas coordinates
            // Flip X coordinate for mirror effect
            player.targetX = (1 - indexTip.x) * gameCanvas.width;
            player.targetY = indexTip.y * gameCanvas.height;
        }
    } else {
        handDetected = false;
        handStatusElement.textContent = '🖐️ Esperando mano...';
        handStatusElement.style.color = '#555';
    }

    canvasCtx.restore();
}

// Start game
function startGame() {
    if (gameActive) return;

    gameActive = true;
    gamePaused = false;
    score = 0;
    level = 1;
    timeLeft = 60;
    stars = [];
    bombs = [];

    updateUI();
    statusElement.textContent = '¡Juego en marcha!';
    startBtn.disabled = true;
    pauseBtn.disabled = false;

    // Start timer
    timerInterval = setInterval(updateTimer, 1000);

    // Start game loop
    requestAnimationFrame(gameLoop);

    // Spawn initial objects
    spawnStar();
    setTimeout(() => spawnBomb(), 2000);
}

// Toggle pause
function togglePause() {
    gamePaused = !gamePaused;
    pauseBtn.textContent = gamePaused ? 'Reanudar' : 'Pausar';
    statusElement.textContent = gamePaused ? 'Juego pausado' : '¡Juego en marcha!';

    if (!gamePaused) {
        requestAnimationFrame(gameLoop);
    }
}

// Reset game
function resetGame() {
    gameActive = false;
    gamePaused = false;
    score = 0;
    level = 1;
    timeLeft = 60;
    stars = [];
    bombs = [];

    if (timerInterval) {
        clearInterval(timerInterval);
    }

    updateUI();
    statusElement.textContent = 'Presiona "Iniciar Juego" para comenzar';
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Pausar';

    // Reset player position
    player.x = 400;
    player.y = 300;
    player.targetX = 400;
    player.targetY = 300;

    drawGame();
}

// Update timer
function updateTimer() {
    if (!gameActive || gamePaused) return;

    timeLeft--;
    timerElement.textContent = timeLeft;

    if (timeLeft <= 0) {
        endGame();
    }
}

// End game
function endGame() {
    gameActive = false;
    clearInterval(timerInterval);

    statusElement.textContent = `¡Juego terminado! Puntuación final: ${score}`;
    startBtn.disabled = false;
    pauseBtn.disabled = true;
}

// Update UI
function updateUI() {
    scoreElement.textContent = score;
    timerElement.textContent = timeLeft;
    levelElement.textContent = level;
}

// Spawn star
function spawnStar() {
    if (!gameActive) return;

    const star = {
        x: Math.random() * (gameCanvas.width - 40) + 20,
        y: Math.random() * (gameCanvas.height - 40) + 20,
        radius: 15,
        color: '#ffd700',
        points: 10
    };

    stars.push(star);

    // Spawn next star
    const delay = Math.max(1000, 3000 - level * 200);
    setTimeout(spawnStar, delay);
}

// Spawn bomb
function spawnBomb() {
    if (!gameActive) return;

    const bomb = {
        x: Math.random() * (gameCanvas.width - 40) + 20,
        y: Math.random() * (gameCanvas.height - 40) + 20,
        radius: 15,
        color: '#e53e3e',
        vx: (Math.random() - 0.5) * 3,
        vy: (Math.random() - 0.5) * 3,
        penalty: 5
    };

    bombs.push(bomb);

    // Spawn next bomb
    const delay = Math.max(2000, 4000 - level * 300);
    setTimeout(spawnBomb, delay);
}

// Game loop
function gameLoop() {
    if (!gameActive || gamePaused) return;

    // Update player position (smooth movement)
    const smoothing = 0.2;
    player.x += (player.targetX - player.x) * smoothing;
    player.y += (player.targetY - player.y) * smoothing;

    // Keep player in bounds
    player.x = Math.max(player.radius, Math.min(gameCanvas.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(gameCanvas.height - player.radius, player.y));

    // Update bombs
    bombs.forEach((bomb, index) => {
        bomb.x += bomb.vx;
        bomb.y += bomb.vy;

        // Bounce off walls
        if (bomb.x <= bomb.radius || bomb.x >= gameCanvas.width - bomb.radius) {
            bomb.vx *= -1;
        }
        if (bomb.y <= bomb.radius || bomb.y >= gameCanvas.height - bomb.radius) {
            bomb.vy *= -1;
        }

        // Check collision with player
        const dist = Math.hypot(player.x - bomb.x, player.y - bomb.y);
        if (dist < player.radius + bomb.radius) {
            score = Math.max(0, score - bomb.penalty);
            bombs.splice(index, 1);
            updateUI();
        }
    });

    // Check star collisions
    stars.forEach((star, index) => {
        const dist = Math.hypot(player.x - star.x, player.y - star.y);
        if (dist < player.radius + star.radius) {
            score += star.points;
            stars.splice(index, 1);
            updateUI();

            // Level up every 50 points
            const newLevel = Math.floor(score / 50) + 1;
            if (newLevel > level) {
                level = newLevel;
                updateUI();
                statusElement.textContent = `¡Nivel ${level}!`;
            }
        }
    });

    // Draw game
    drawGame();

    // Continue loop
    requestAnimationFrame(gameLoop);
}

// Draw game
function drawGame() {
    // Clear canvas
    gameCtx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    gameCtx.fillRect(0, 0, gameCanvas.width, gameCanvas.height);

    // Draw grid
    gameCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    gameCtx.lineWidth = 1;
    for (let i = 0; i < gameCanvas.width; i += 50) {
        gameCtx.beginPath();
        gameCtx.moveTo(i, 0);
        gameCtx.lineTo(i, gameCanvas.height);
        gameCtx.stroke();
    }
    for (let i = 0; i < gameCanvas.height; i += 50) {
        gameCtx.beginPath();
        gameCtx.moveTo(0, i);
        gameCtx.lineTo(gameCanvas.width, i);
        gameCtx.stroke();
    }

    // Draw stars
    stars.forEach(star => {
        drawStar(star.x, star.y, star.radius, star.color);
    });

    // Draw bombs
    bombs.forEach(bomb => {
        // Draw bomb
        gameCtx.beginPath();
        gameCtx.arc(bomb.x, bomb.y, bomb.radius, 0, Math.PI * 2);
        gameCtx.fillStyle = bomb.color;
        gameCtx.fill();
        gameCtx.strokeStyle = '#fff';
        gameCtx.lineWidth = 2;
        gameCtx.stroke();

        // Draw fuse
        gameCtx.beginPath();
        gameCtx.moveTo(bomb.x, bomb.y - bomb.radius);
        gameCtx.lineTo(bomb.x - 5, bomb.y - bomb.radius - 8);
        gameCtx.strokeStyle = '#8b4513';
        gameCtx.lineWidth = 3;
        gameCtx.stroke();

        // Draw spark
        gameCtx.beginPath();
        gameCtx.arc(bomb.x - 5, bomb.y - bomb.radius - 8, 3, 0, Math.PI * 2);
        gameCtx.fillStyle = '#ffa500';
        gameCtx.fill();
    });

    // Draw player
    gameCtx.beginPath();
    gameCtx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    gameCtx.fillStyle = player.color;
    gameCtx.fill();
    gameCtx.strokeStyle = '#fff';
    gameCtx.lineWidth = 3;
    gameCtx.stroke();

    // Draw glow effect
    const gradient = gameCtx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.radius * 1.5);
    gradient.addColorStop(0, 'rgba(66, 153, 225, 0.3)');
    gradient.addColorStop(1, 'rgba(66, 153, 225, 0)');
    gameCtx.fillStyle = gradient;
    gameCtx.beginPath();
    gameCtx.arc(player.x, player.y, player.radius * 1.5, 0, Math.PI * 2);
    gameCtx.fill();

    // Draw crosshair on player
    gameCtx.strokeStyle = '#fff';
    gameCtx.lineWidth = 2;
    gameCtx.beginPath();
    gameCtx.moveTo(player.x - 10, player.y);
    gameCtx.lineTo(player.x + 10, player.y);
    gameCtx.stroke();
    gameCtx.beginPath();
    gameCtx.moveTo(player.x, player.y - 10);
    gameCtx.lineTo(player.x, player.y + 10);
    gameCtx.stroke();
}

// Draw star shape
function drawStar(x, y, radius, color) {
    const spikes = 5;
    const outerRadius = radius;
    const innerRadius = radius * 0.5;
    let rot = Math.PI / 2 * 3;
    let step = Math.PI / spikes;

    gameCtx.beginPath();
    gameCtx.moveTo(x, y - outerRadius);

    for (let i = 0; i < spikes; i++) {
        gameCtx.lineTo(x + Math.cos(rot) * outerRadius, y + Math.sin(rot) * outerRadius);
        rot += step;
        gameCtx.lineTo(x + Math.cos(rot) * innerRadius, y + Math.sin(rot) * innerRadius);
        rot += step;
    }

    gameCtx.lineTo(x, y - outerRadius);
    gameCtx.closePath();
    gameCtx.fillStyle = color;
    gameCtx.fill();
    gameCtx.strokeStyle = '#fff';
    gameCtx.lineWidth = 2;
    gameCtx.stroke();

    // Add glow
    const gradient = gameCtx.createRadialGradient(x, y, 0, x, y, radius * 2);
    gradient.addColorStop(0, 'rgba(255, 215, 0, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');
    gameCtx.fillStyle = gradient;
    gameCtx.beginPath();
    gameCtx.arc(x, y, radius * 2, 0, Math.PI * 2);
    gameCtx.fill();
}

// Initialize game when page loads
window.addEventListener('load', init);
