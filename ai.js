
const WIN_COMBOS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], 
    [0, 3, 6], [1, 4, 7], [2, 5, 8], 
    [0, 4, 8], [2, 4, 6]             
];

function checkWinnerForAI(board) {
    for (let combo of WIN_COMBOS) {
        const [a, b, c] = combo;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a]; 
        }
    }
    if (!board.includes(null)) return 'DRAW';
    return null;
}

function minimax(board, depth, isMaximizing, aiMark, humanMark, alpha, beta) {
    const result = checkWinnerForAI(board);
    if (result === aiMark) return 10 - depth;
    if (result === humanMark) return depth - 10;
    if (result === 'DRAW') return 0;

    if (isMaximizing) {
        let bestScore = -Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === null) {
                board[i] = aiMark;
                let score = minimax(board, depth + 1, false, aiMark, humanMark, alpha, beta);
                board[i] = null;
                bestScore = Math.max(score, bestScore);
                alpha = Math.max(alpha, score);
                if (beta <= alpha) break; 
            }
        }
        return bestScore;
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === null) {
                board[i] = humanMark;
                let score = minimax(board, depth + 1, true, aiMark, humanMark, alpha, beta);
                board[i] = null;
                bestScore = Math.min(score, bestScore);
                beta = Math.min(beta, score);
                if (beta <= alpha) break; 
            }
        }
        return bestScore;
    }
}

function getHardMove(board, aiMark, humanMark) {
    let bestScore = -Infinity;
    let bestMoves = [];

    for (let i = 0; i < 9; i++) {
        if (board[i] === null) {
            board[i] = aiMark;
            let score = minimax(board, 0, false, aiMark, humanMark, -Infinity, Infinity);
            board[i] = null;
            
            if (score > bestScore) {
                bestScore = score;
                bestMoves = [i];
            } else if (score === bestScore) {
                bestMoves.push(i);
            }
        }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function getEasyMove(board) {
    const available = board.map((val, idx) => val === null ? idx : null).filter(val => val !== null);
    if (available.length === 0) return -1;
    return available[Math.floor(Math.random() * available.length)];
}

function getMediumMove(board, aiMark, humanMark) {
    // Semi-smart, mix of hard and easy
    if (Math.random() > 0.4) {
        return getHardMove(board, aiMark, humanMark);
    } else {
        return getEasyMove(board);
    }
}

function getAIMove(board, difficulty, aiMark, humanMark) {
    switch(difficulty) {
        case 'easy': return getEasyMove(board);
        case 'medium': return getMediumMove(board, aiMark, humanMark);
        case 'hard': return getHardMove(board, aiMark, humanMark);
        default: return getEasyMove(board);
    }
}

function evaluateBoardScore(board, aiMark, humanMark) {
    const aiWinProb = minimax(board, 0, true, aiMark, humanMark, -Infinity, Infinity);
    let scaled = (aiWinProb + 10) / 20; 
    scaled = Math.max(0, Math.min(1, scaled));
    return scaled * 100;
}
