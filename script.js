document.addEventListener('DOMContentLoaded', () => {
    let audioCtx = null;
    
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if(audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function playTone(freq, type, duration, vol=0.1) {
        if (!audioCtx) return;
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);
        
        gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + duration);
    }

    const sounds = {
        moveX: () => playTone(880, 'square', 0.1, 0.05),
        moveO: () => playTone(440, 'sine', 0.15, 0.05),
        win: () => {
            playTone(440, 'triangle', 0.1, 0.1);
            setTimeout(() => playTone(554, 'triangle', 0.1, 0.1), 100);
            setTimeout(() => playTone(659, 'triangle', 0.2, 0.1), 200);
            setTimeout(() => playTone(880, 'triangle', 0.4, 0.1), 300);
        },
        lose: () => {
            playTone(300, 'sawtooth', 0.2, 0.1);
            setTimeout(() => playTone(250, 'sawtooth', 0.2, 0.1), 200);
            setTimeout(() => playTone(200, 'sawtooth', 0.4, 0.1), 400);
        },
        draw: () => {
            playTone(300, 'square', 0.2, 0.05);
            setTimeout(() => playTone(300, 'square', 0.2, 0.05), 200);
        },
        click: () => playTone(1000, 'sine', 0.05, 0.02)
    };

    function createParticles() {
        const container = document.getElementById('particles-container');
        for (let i = 0; i < 30; i++) {
            const particle = document.createElement('div');
            particle.classList.add('particle');
            const size = Math.random() * 5 + 2;
            particle.style.width = `${size}px`;
            particle.style.height = `${size}px`;
            particle.style.left = `${Math.random() * 100}vw`;
            particle.style.animationDuration = `${Math.random() * 10 + 5}s`;
            particle.style.animationDelay = `${Math.random() * 5}s`;
            container.appendChild(particle);
        }
    }
    createParticles();

    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('fade-out');
    }, 2000);

    let board = Array(9).fill(null);
    let currentPlayer = 'X'; 
    let gameActive = false; 
    let isAITurn = false;
    
    let gameMode = 'pve'; 
    let aiDifficulty = 'hard';
    let humanMark = 'X';
    let aiMark = 'O';

    
    let stats = { p1: 0, p2: 0, draws: 0 };
    
    const cells = document.querySelectorAll('.cell');
    const turnDisplay = document.getElementById('turn-display');
    const aiIndicator = document.getElementById('ai-indicator');
    const moveLog = document.getElementById('move-log');
    
    function loadStats() {
        const saved = localStorage.getItem('quantumxo_stats');
        if (saved) {
            stats = JSON.parse(saved);
            updateStatsUI();
        }
    }
    function saveStats() {
        localStorage.setItem('quantumxo_stats', JSON.stringify(stats));
        updateStatsUI();
    }
    function updateStatsUI() {
        document.getElementById('stat-p1').textContent = stats.p1;
        document.getElementById('stat-draws').textContent = stats.draws;
        document.getElementById('stat-p2').textContent = stats.p2;
    }

    document.body.addEventListener('click', () => initAudio(), { once: true });
    
    document.querySelectorAll('button, select').forEach(el => {
        el.addEventListener('click', () => { initAudio(); sounds.click(); });
    });

    document.getElementById('theme-toggle').addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        document.body.classList.toggle('dark-theme');
    });

    document.getElementById('mode-select').addEventListener('change', (e) => {
        gameMode = e.target.value;
        document.getElementById('difficulty-group').style.display = gameMode === 'pvp' ? 'none' : 'flex';
        document.getElementById('mark-group').style.display = gameMode === 'eve' ? 'none' : 'flex';
        resetGame();
    });

    document.getElementById('difficulty-select').addEventListener('change', (e) => {
        aiDifficulty = e.target.value;
        if(gameMode === 'pve' || gameMode === 'eve') resetGame();
    });

    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            humanMark = e.target.dataset.mark;
            aiMark = humanMark === 'X' ? 'O' : 'X';
            resetGame();
        });
    });

    document.getElementById('restart-btn').addEventListener('click', resetGame);
    document.getElementById('reset-stats-btn').addEventListener('click', () => {
        stats = { p1: 0, p2: 0, draws: 0 };
        saveStats();
        logMove("Telemetry purged.", "sys-msg");
    });
    document.getElementById('modal-close').addEventListener('click', () => {
        document.getElementById('modal-overlay').classList.add('hidden');
        resetGame();
    });

    cells.forEach(cell => {
        cell.addEventListener('click', (e) => handleCellClick(e.target));
    });

    function logMove(msg, type) {
        const li = document.createElement('li');
        li.classList.add('log-item', type);
        li.textContent = msg;
        moveLog.prepend(li);
        if (moveLog.children.length > 20) {
            moveLog.lastChild.remove();
        }
    }

    function updateEvalBar() {
        if (gameMode === 'pvp') {
            document.getElementById('eval-bar-fill').style.width = '50%';
            document.getElementById('prob-text').textContent = 'N/A';
            return;
        }
        
        let pMark1 = aiMark;
        let pMark2 = humanMark;
        
        if (gameMode === 'eve') {
            pMark1 = 'X';
            pMark2 = 'O';
        }

        const prob = evaluateBoardScore(board, pMark1, pMark2);
        document.getElementById('eval-bar-fill').style.width = `${prob}%`;
        document.getElementById('prob-text').textContent = `${Math.round(prob)}%`;
    }

    function checkWin(currentBoard) {
        return checkWinnerForAI(currentBoard); // from ai.js
    }

    function handleWin(winner) {
        gameActive = false;
        let msg = "";
        
        const combos = [
            [0,1,2], [3,4,5], [6,7,8],
            [0,3,6], [1,4,7], [2,5,8],
            [0,4,8], [2,4,6]
        ];
        
        let winCombo = null;
        for (let combo of combos) {
            const [a,b,c] = combo;
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                winCombo = combo;
                break;
            }
        }
        
        if (winCombo) {
            winCombo.forEach(idx => cells[idx].classList.add('win-highlight'));
        }

        if (winner === 'DRAW') {
            msg = "DRAW DETECTED";
            stats.draws++;
            sounds.draw();
            logMove("Game ended in a draw.", "sys-msg");
        } else {
            msg = `${winner} HAS WON`;
            if (gameMode === 'pve') {
                if (winner === humanMark) {
                    stats.p1++;
                    sounds.win();
                    msg = "HUMAN WINS";
                } else {
                    stats.p2++;
                    sounds.lose();
                    msg = "AI WINS";
                }
            } else if (gameMode === 'pvp') {
                if (winner === 'X') { stats.p1++; msg = "PLAYER 1 WINS"; }
                else { stats.p2++; msg = "PLAYER 2 WINS"; }
                sounds.win();
            } else {
                if (winner === 'X') { stats.p1++; msg = "AI-X WINS"; }
                else { stats.p2++; msg = "AI-O WINS"; }
                sounds.lose(); 
            }
            logMove(msg, "sys-msg");
        }

        saveStats();
        
        setTimeout(() => {
            document.getElementById('modal-result').textContent = msg;
            document.getElementById('modal-title').setAttribute('data-text', msg);
            document.getElementById('modal-overlay').classList.remove('hidden');
        }, 1000);
    }

    function processTurn(index, player) {
        board[index] = player;
        const cell = cells[index];
        cell.textContent = player;
        cell.classList.add(player.toLowerCase() + '-mark', 'occupied');
        
        if (player === 'X') sounds.moveX();
        else sounds.moveO();

        logMove(`Entity ${player} claimed sector ${index}`, player.toLowerCase() + '-move');
        
        updateEvalBar();

        const result = checkWin(board);
        if (result) {
            handleWin(result);
            return;
        }

        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        updateTurnDisplay();

        if (gameActive) {
            checkAITurn();
        }
    }

    function handleCellClick(cell) {
        if (!gameActive || isAITurn) return;
        const index = parseInt(cell.dataset.index);
        
        if (board[index] !== null) return; // already taken

        processTurn(index, currentPlayer);
    }

    function updateTurnDisplay() {
        if (gameMode === 'pve') {
            if (currentPlayer === humanMark) {
                turnDisplay.textContent = "YOUR TURN";
                turnDisplay.style.color = currentPlayer === 'X' ? 'var(--neon-blue)' : 'var(--neon-purple)';
            } else {
                turnDisplay.textContent = "AI TURN";
                turnDisplay.style.color = 'var(--neon-pink)';
            }
        } else if (gameMode === 'pvp') {
            turnDisplay.textContent = `PLAYER ${currentPlayer === 'X' ? '1' : '2'} (${currentPlayer})`;
            turnDisplay.style.color = currentPlayer === 'X' ? 'var(--neon-blue)' : 'var(--neon-purple)';
        } else {
            turnDisplay.textContent = `AI ${currentPlayer} TURN`;
            turnDisplay.style.color = 'var(--neon-pink)';
        }
    }

    function checkAITurn() {
        if (gameMode === 'pvp') return;
        if (gameMode === 'pve' && currentPlayer === humanMark) return;

        isAITurn = true;
        turnDisplay.classList.add('hidden');
        aiIndicator.classList.remove('hidden');

        // Fake think time for UX
        const thinkTime = Math.random() * 500 + 500; // 500ms - 1000ms
        
        setTimeout(() => {
            turnDisplay.classList.remove('hidden');
            aiIndicator.classList.add('hidden');
            
            let bestMove = -1;
            
            if (gameMode === 'pve') {
                bestMove = getAIMove(board, aiDifficulty, aiMark, humanMark);
            } else if (gameMode === 'eve') {
                // In EvE, let both use selected difficulty but maybe slight randomness so games aren't always identical
                let m1 = currentPlayer;
                let m2 = currentPlayer === 'X' ? 'O' : 'X';
                bestMove = getAIMove(board, aiDifficulty, m1, m2);
            }

            if (bestMove !== -1) {
                processTurn(bestMove, currentPlayer);
            }
            
            isAITurn = false;
        }, thinkTime);
    }

    function resetGame() {
        board.fill(null);
        currentPlayer = 'X';
        gameActive = true;
        isAITurn = false;
        
        cells.forEach(cell => {
            cell.textContent = '';
            cell.className = 'cell cyber-hover'; // reset classes
        });
        
        turnDisplay.classList.remove('hidden');
        aiIndicator.classList.add('hidden');
        
        moveLog.innerHTML = '<li class="log-item sys-msg">Sequence Reinitialized.</li>';
        
        updateEvalBar();
        updateTurnDisplay();
        logMove(`Mode: ${gameMode.toUpperCase()}, P1: ${humanMark}, Diff: ${aiDifficulty}`, "sys-msg");

        if (gameMode === 'eve' || (gameMode === 'pve' && aiMark === 'X')) {
            checkAITurn();
        }
    }

    // Initialize
    loadStats();
    resetGame();
});
