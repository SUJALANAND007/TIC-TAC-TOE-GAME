const STORAGE_KEY = 'neon_ttt_records_v1';

const THEMES = [
  { id: 'emerald', name: 'Neon Emerald', color: '#00f5a0', glow: 'rgba(0, 245, 160, 0.48)', prismatic: false },
  { id: 'cyan', name: 'Electric Cyan', color: '#00d9ff', glow: 'rgba(0, 217, 255, 0.48)', prismatic: false },
  { id: 'amber', name: 'Solar Amber', color: '#ffb703', glow: 'rgba(255, 183, 3, 0.48)', prismatic: false },
  { id: 'violet', name: 'Cyber Violet', color: '#b56bff', glow: 'rgba(181, 107, 255, 0.48)', prismatic: false },
  { id: 'crimson', name: 'Crimson Pulse', color: '#ff3366', glow: 'rgba(255, 51, 102, 0.48)', prismatic: false },
  { id: 'prismatic', name: 'Prismatic Gradient', color: '#00f5d4', glow: 'rgba(168, 85, 247, 0.55)', prismatic: true }
];

const MAPS = [
  { id: 'classic3', name: 'Classic 3x3', size: 3, winLen: 3, blocked: [] },
  { id: 'tactical4', name: 'Tactical 4x4', size: 4, winLen: 4, blocked: [] },
  { id: 'fortress4', name: 'Fortress 4x4', size: 4, winLen: 3, blocked: [5, 10] },
  { id: 'grand5', name: 'Grand 5x5', size: 5, winLen: 4, blocked: [] }
];

const state = {
  mode: 'pvp',          // 'pvp' | 'ai'
  aiTier: 'smart',      // 'casual' | 'smart' | 'unbeatable'
  mapId: 'classic3',
  themeX: 'cyan',
  themeO: 'crimson',
  board: [],
  currentTurn: 'X',
  gameOver: false,
  aiThinking: false,
  winLine: [],
  session: { X: 0, O: 0, D: 0, streak: 0, lastWinner: null },
  resetConfirm: false,
  resetTimer: null
};

// DOM references
const boardEl = document.getElementById('gameBoard');
const statusBanner = document.getElementById('statusBanner');
const hudTurn = document.getElementById('hudTurn');
const hudSession = document.getElementById('hudSession');
const hudStreak = document.getElementById('hudStreak');
const mapSelector = document.getElementById('mapSelector');
const themeXSelector = document.getElementById('themeXSelector');
const themeOSelector = document.getElementById('themeOSelector');
const modeSelector = document.getElementById('modeSelector');
const aiTierWrap = document.getElementById('aiTierWrap');
const aiTierSelector = document.getElementById('aiTierSelector');
const tagXInput = document.getElementById('tagX');
const tagOInput = document.getElementById('tagO');
const mapFilter = document.getElementById('mapFilter');
const leaderboardBody = document.getElementById('leaderboardBody');
const newRoundBtn = document.getElementById('newRoundBtn');
const resetSessionBtn = document.getElementById('resetSessionBtn');
const resetScoresBtn = document.getElementById('resetScoresBtn');

function getActiveMap() {
  return MAPS.find(m => m.id === state.mapId) || MAPS[0];
}

function getTheme(id) {
  return THEMES.find(t => t.id === id) || THEMES[0];
}

function applyThemeVars() {
  const tx = getTheme(state.themeX);
  const to = getTheme(state.themeO);
  document.documentElement.style.setProperty('--accent-x', tx.color);
  document.documentElement.style.setProperty('--accent-x-glow', tx.glow);
  document.documentElement.style.setProperty('--accent-o', to.color);
  document.documentElement.style.setProperty('--accent-o-glow', to.glow);
}

function buildMapCards() {
  mapSelector.innerHTML = '';
  MAPS.forEach(map => {
    const btn = document.createElement('button');
    btn.className = `map-card${map.id === state.mapId ? ' active' : ''}`;
    btn.dataset.map = map.id;

    const preview = document.createElement('div');
    preview.className = 'mini-preview';
    preview.style.gridTemplateColumns = `repeat(${map.size}, 1fr)`;
    for (let i = 0; i < map.size * map.size; i++) {
      const mc = document.createElement('div');
      mc.className = `mini-cell${map.blocked.includes(i) ? ' blocked' : ''}`;
      preview.appendChild(mc);
    }

    const meta = document.createElement('div');
    meta.className = 'map-meta';
    meta.innerHTML = `<span class="map-name">${map.name}</span><span class="map-sub">${map.winLen} in a row</span>`;

    btn.appendChild(preview);
    btn.appendChild(meta);
    btn.addEventListener('click', () => {
      state.mapId = map.id;
      buildMapCards();
      startNewRound();
    });
    mapSelector.appendChild(btn);
  });
}

function buildSwatches() {
  const renderRow = (container, player) => {
    container.innerHTML = '';
    const activeId = player === 'X' ? state.themeX : state.themeO;
    THEMES.forEach(theme => {
      const btn = document.createElement('button');
      btn.className = `swatch-btn${theme.prismatic ? ' swatch-prismatic' : ''}${theme.id === activeId ? ' active' : ''}`;
      btn.title = theme.name;
      if (!theme.prismatic) {
        btn.style.background = theme.color;
      }
      btn.addEventListener('click', () => {
        if (player === 'X') {
          if (state.themeO === theme.id) state.themeO = state.themeX;
          state.themeX = theme.id;
        } else {
          if (state.themeX === theme.id) state.themeX = state.themeO;
          state.themeO = theme.id;
        }
        applyThemeVars();
        buildSwatches();
        renderBoard();
      });
      container.appendChild(btn);
    });
  };
  renderRow(themeXSelector, 'X');
  renderRow(themeOSelector, 'O');
}

function generateWinLines(size, winLen, blocked) {
  const lines = [];
  const blockedSet = new Set(blocked);
  const dirs = [
    [0, 1],  // horizontal
    [1, 0],  // vertical
    [1, 1],  // diag down-right
    [1, -1]  // diag down-left
  ];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        const line = [];
        let valid = true;
        for (let k = 0; k < winLen; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
            valid = false;
            break;
          }
          const idx = nr * size + nc;
          if (blockedSet.has(idx)) {
            valid = false;
            break;
          }
          line.push(idx);
        }
        if (valid) lines.push(line);
      }
    }
  }
  return lines;
}

function checkWinner(board, lines) {
  for (const line of lines) {
    const first = board[line[0]];
    if (!first || first === '#') continue;
    if (line.every(idx => board[idx] === first)) {
      return { winner: first, line };
    }
  }
  if (board.every(cell => cell !== '')) {
    return { winner: 'D', line: [] };
  }
  return null;
}

function startNewRound() {
  const map = getActiveMap();
  state.board = Array(map.size * map.size).fill('');
  map.blocked.forEach(idx => { state.board[idx] = '#'; });
  state.currentTurn = 'X';
  state.gameOver = false;
  state.aiThinking = false;
  state.winLine = [];
  updateHUD();
  updateStatus();
  renderBoard();
}

function renderBoard() {
  const map = getActiveMap();
  const tx = getTheme(state.themeX);
  const to = getTheme(state.themeO);
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${map.size}, 1fr)`;

  const fontSize = map.size === 3 ? '3.1rem' : map.size === 4 ? '2.2rem' : '1.7rem';

  state.board.forEach((val, idx) => {
    const cell = document.createElement('button');
    cell.className = 'cell';
    cell.style.fontSize = fontSize;
    cell.dataset.index = idx;

    if (val === '#') {
      cell.classList.add('blocked');
      cell.disabled = true;
    } else if (val === 'X' || val === 'O') {
      cell.textContent = val;
      cell.classList.add('filled', val === 'X' ? 'mark-x' : 'mark-o');
      if ((val === 'X' && tx.prismatic) || (val === 'O' && to.prismatic)) {
        cell.classList.add('prismatic-text');
      }
      if (state.winLine.includes(idx)) {
        cell.classList.add('win-cell');
      }
    } else if (state.gameOver || state.aiThinking) {
      cell.classList.add('disabled');
    }

    cell.addEventListener('click', () => handleCellClick(idx));
    boardEl.appendChild(cell);
  });
}

function getPlayerLabel(mark) {
  if (mark === 'X') return (tagXInput.value.trim() || 'PLAYER X').toUpperCase();
  if (state.mode === 'ai') return `AI (${state.aiTier.toUpperCase()})`;
  return (tagOInput.value.trim() || 'PLAYER O').toUpperCase();
}

function updateStatus(result = null) {
  if (!result) {
    if (state.aiThinking) {
      statusBanner.textContent = `${getPlayerLabel('O')} is calculating...`;
    } else {
      statusBanner.textContent = `${getPlayerLabel(state.currentTurn)}'s Turn (${state.currentTurn})`;
    }
    return;
  }
  if (result.winner === 'D') {
    statusBanner.textContent = 'Round Drawn — Grid Full!';
  } else {
    statusBanner.textContent = `${getPlayerLabel(result.winner)} Wins!`;
  }
}

function updateHUD() {
  hudTurn.textContent = state.gameOver ? 'END' : state.currentTurn;
  hudSession.textContent = `${state.session.X} / ${state.session.O} / ${state.session.D}`;
  hudStreak.textContent = state.session.streak > 0
    ? `${state.session.streak} (${state.session.lastWinner})`
    : '0';
}

function handleCellClick(idx) {
  if (state.gameOver || state.aiThinking) return;
  if (state.board[idx] !== '') return;

  makeMove(idx, state.currentTurn);

  if (!state.gameOver && state.mode === 'ai' && state.currentTurn === 'O') {
    state.aiThinking = true;
    updateStatus();
    renderBoard();
    setTimeout(() => {
      const move = computeAIMove();
      state.aiThinking = false;
      if (move !== -1 && !state.gameOver) {
        makeMove(move, 'O');
      }
    }, 220);
  }
}

function makeMove(idx, mark) {
  const map = getActiveMap();
  const lines = generateWinLines(map.size, map.winLen, map.blocked);
  state.board[idx] = mark;

  const result = checkWinner(state.board, lines);
  if (result) {
    state.gameOver = true;
    state.winLine = result.line;
    recordOutcome(result.winner);
    updateHUD();
    updateStatus(result);
    renderBoard();
    return;
  }

  state.currentTurn = mark === 'X' ? 'O' : 'X';
  updateHUD();
  updateStatus();
  renderBoard();
}

/* AI Engine (Casual, Smart, Unbeatable with Alpha-Beta Minimax) */
function computeAIMove() {
  const map = getActiveMap();
  const lines = generateWinLines(map.size, map.winLen, map.blocked);
  const empty = [];
  for (let i = 0; i < state.board.length; i++) {
    if (state.board[i] === '') empty.push(i);
  }
  if (empty.length === 0) return -1;

  // Immediate win check
  const winMove = findImmediateMove('O', empty, lines);
  const blockMove = findImmediateMove('X', empty, lines);

  if (state.aiTier === 'casual') {
    if (winMove !== -1 && Math.random() < 0.6) return winMove;
    if (blockMove !== -1 && Math.random() < 0.45) return blockMove;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  if (state.aiTier === 'smart') {
    if (winMove !== -1) return winMove;
    if (blockMove !== -1) return blockMove;
    if (Math.random() < 0.25) return empty[Math.floor(Math.random() * empty.length)];
    return getBestMinimaxMove(empty, lines, map.size === 3 ? 5 : 3);
  }

  // Unbeatable tier
  if (winMove !== -1) return winMove;
  if (blockMove !== -1) return blockMove;
  const maxDepth = map.size === 3 ? 9 : map.size === 4 ? 4 : 3;
  return getBestMinimaxMove(empty, lines, maxDepth);
}

function findImmediateMove(mark, empty, lines) {
  for (const idx of empty) {
    state.board[idx] = mark;
    const res = checkWinner(state.board, lines);
    state.board[idx] = '';
    if (res && res.winner === mark) return idx;
  }
  return -1;
}

function evaluateBoard(board, lines) {
  let score = 0;
  for (const line of lines) {
    let oCount = 0;
    let xCount = 0;
    for (const idx of line) {
      if (board[idx] === 'O') oCount++;
      else if (board[idx] === 'X') xCount++;
    }
    if (oCount > 0 && xCount === 0) score += Math.pow(10, oCount);
    else if (xCount > 0 && oCount === 0) score -= Math.pow(10, xCount);
  }
  return score;
}

function minimax(board, lines, depth, maxDepth, isMax, alpha, beta) {
  const res = checkWinner(board, lines);
  if (res) {
    if (res.winner === 'O') return 100000 - depth;
    if (res.winner === 'X') return -100000 + depth;
    return 0;
  }
  if (depth >= maxDepth) {
    return evaluateBoard(board, lines);
  }

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== '') continue;
      board[i] = 'O';
      const val = minimax(board, lines, depth + 1, maxDepth, false, alpha, beta);
      board[i] = '';
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== '') continue;
      board[i] = 'X';
      const val = minimax(board, lines, depth + 1, maxDepth, true, alpha, beta);
      board[i] = '';
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function getBestMinimaxMove(empty, lines, maxDepth) {
  const map = getActiveMap();
  const center = Math.floor((map.size * map.size) / 2);
  if (empty.length === map.size * map.size - map.blocked.length && state.board[center] === '') {
    return center;
  }

  let bestScore = -Infinity;
  let bestMove = empty[0];
  const boardCopy = [...state.board];

  for (const idx of empty) {
    boardCopy[idx] = 'O';
    const score = minimax(boardCopy, lines, 0, maxDepth, false, -Infinity, Infinity);
    boardCopy[idx] = '';
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

/* Persistence & Scoreboard */
function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function recordOutcome(winner) {
  if (winner === 'X') {
    state.session.X++;
    state.session.streak = state.session.lastWinner === 'X' ? state.session.streak + 1 : 1;
    state.session.lastWinner = 'X';
  } else if (winner === 'O') {
    state.session.O++;
    state.session.streak = state.session.lastWinner === 'O' ? state.session.streak + 1 : 1;
    state.session.lastWinner = 'O';
  } else {
    state.session.D++;
    state.session.streak = 0;
    state.session.lastWinner = null;
  }

  const records = loadRecords();
  records.push({
    mapId: state.mapId,
    playerX: getPlayerLabel('X'),
    playerO: getPlayerLabel('O'),
    themeX: state.themeX,
    themeO: state.themeO,
    winner,
    timestamp: Date.now()
  });
  saveRecords(records);
  renderLeaderboard();
}

function renderLeaderboard() {
  const filter = mapFilter.value;
  const records = loadRecords().filter(r => filter === 'all' || r.mapId === filter);
  const stats = new Map();

  const ensure = (name, themeId) => {
    if (!stats.has(name)) {
      stats.set(name, { name, wins: 0, losses: 0, draws: 0, themeId });
    }
    const entry = stats.get(name);
    entry.themeId = themeId;
    return entry;
  };

  records.forEach(r => {
    const sx = ensure(r.playerX, r.themeX);
    const so = ensure(r.playerO, r.themeO);
    if (r.winner === 'X') {
      sx.wins++;
      so.losses++;
    } else if (r.winner === 'O') {
      so.wins++;
      sx.losses++;
    } else {
      sx.draws++;
      so.draws++;
    }
  });

  const sorted = Array.from(stats.values()).sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    const rateA = a.wins / Math.max(1, a.wins + a.losses + a.draws);
    const rateB = b.wins / Math.max(1, b.wins + b.losses + b.draws);
    return rateB - rateA;
  });

  if (sorted.length === 0) {
    leaderboardBody.innerHTML = '<tr><td colspan="5" class="empty-row">No matches recorded yet.</td></tr>';
    return;
  }

  leaderboardBody.innerHTML = sorted.slice(0, 10).map((row, i) => {
    const total = row.wins + row.losses + row.draws;
    const winPct = total ? Math.round((row.wins / total) * 100) : 0;
    const theme = getTheme(row.themeId);
    const dotStyle = theme.prismatic
      ? 'background: linear-gradient(135deg, #00f5d4, #a855f7, #ff3366);'
      : `background: ${theme.color};`;
    return `
      <tr>
        <td>${i + 1}</td>
        <td><span class="player-cell"><span class="theme-dot" style="${dotStyle}"></span>${row.name}</span></td>
        <td>${row.wins}</td>
        <td>${row.losses}</td>
        <td>${winPct}%</td>
      </tr>
    `;
  }).join('');
}

/* Event Listeners */
modeSelector.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  state.mode = btn.dataset.mode;
  modeSelector.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
  aiTierWrap.classList.toggle('hidden', state.mode !== 'ai');
  tagOInput.disabled = state.mode === 'ai';
  startNewRound();
});

aiTierSelector.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  state.aiTier = btn.dataset.tier;
  aiTierSelector.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
  startNewRound();
});

mapFilter.addEventListener('change', renderLeaderboard);
newRoundBtn.addEventListener('click', startNewRound);

resetSessionBtn.addEventListener('click', () => {
  state.session = { X: 0, O: 0, D: 0, streak: 0, lastWinner: null };
  updateHUD();
  startNewRound();
});

resetScoresBtn.addEventListener('click', () => {
  if (!state.resetConfirm) {
    state.resetConfirm = true;
    resetScoresBtn.textContent = 'Click Again to Confirm';
    resetScoresBtn.classList.add('confirming');
    state.resetTimer = setTimeout(() => {
      state.resetConfirm = false;
      resetScoresBtn.textContent = 'Reset Scores';
      resetScoresBtn.classList.remove('confirming');
    }, 3000);
    return;
  }
  clearTimeout(state.resetTimer);
  state.resetConfirm = false;
  resetScoresBtn.textContent = 'Reset Scores';
  resetScoresBtn.classList.remove('confirming');
  localStorage.removeItem(STORAGE_KEY);
  renderLeaderboard();
});

window.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT') return;
  if (e.key.toLowerCase() === 'r') startNewRound();
});

/* Init */
applyThemeVars();
buildMapCards();
buildSwatches();
renderLeaderboard();
startNewRound();
