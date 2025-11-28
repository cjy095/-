const fruits = [
  { key: "banana", emoji: "🍌", color: "#f7d154" },
  { key: "strawberry", emoji: "🍓", color: "#ff4d6d" },
  { key: "grape", emoji: "🍇", color: "#7a3e9d" },
  { key: "melon", emoji: "🍈", color: "#66c24f" }
]
let players = []
let penaltyPile = []
let currentTurn = 0
let started = false
let aiFlipTimer = null
let bellRaceActive = false
let bellRaceTimeouts = []
let aiBellMinMs = 700
let aiBellMaxMs = 1200
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}
function makeDeck() {
  const deck = []
  const repeats = 3
  for (const f of fruits) {
    for (let n = 1; n <= 5; n++) {
      for (let r = 0; r < repeats; r++) {
        deck.push({ fruit: f.key, emoji: f.emoji, color: f.color, count: n })
      }
    }
  }
  return shuffle(deck)
}
function startGame() {
  const n = parseInt(document.getElementById("playerCount").value, 10)
  const deck = makeDeck()
  players = Array.from({ length: n }, (_, i) => ({ name: `플레이어 ${i + 1}`, deck: [], faceUp: [], eliminated: false, isAI: i !== 0 }))
  penaltyPile = []
  let idx = 0
  for (const c of deck) {
    players[idx % n].deck.push(c)
    idx++
  }
  currentTurn = 0
  started = true
  buildPlayersUI()
  render()
  setMessage("게임 시작")
}
function buildPlayersUI() {
  for (let i = 0; i < 4; i++) {
    const slot = document.getElementById(`slot-${i}`)
    if (!slot) continue
    slot.style.display = i < players.length ? "grid" : "none"
  }
  players.forEach((p, i) => {
    const slot = document.getElementById(`slot-${i}`)
    if (!slot) return
    slot.querySelectorAll(".flip").forEach(b => b.remove())
    const deckCountEl = document.createElement("div")
    deckCountEl.className = "meta"
    deckCountEl.innerHTML = `덱: <span class="deckCount" data-i="${i}">0</span>`
    slot.appendChild(deckCountEl)
    if (!p.isAI) {
      const btn = document.createElement("button")
      btn.className = "flip"
      btn.setAttribute("data-i", String(i))
      btn.textContent = "뒤집기"
      slot.appendChild(btn)
      btn.addEventListener("click", e => {
        const ii = parseInt(e.currentTarget.getAttribute("data-i"), 10)
        flip(ii)
      })
    }
  })
}
function topCounts() {
  const counts = {}
  for (const f of fruits) counts[f.key] = 0
  players.forEach(p => {
    if (p.faceUp.length) counts[p.faceUp[p.faceUp.length - 1].fruit] += p.faceUp[p.faceUp.length - 1].count
  })
  return counts
}
function anyFive(counts) {
  for (const k of Object.keys(counts)) if (counts[k] === 5) return k
  return null
}
function flip(i) {
  if (!started) return
  if (players[i].eliminated) return
  if (i !== currentTurn) return
  if (!players[i].deck.length) { setMessage(`${players[i].name}는 뒤집을 카드가 없음`) ; nextTurn() ; return }
  const c = players[i].deck.shift()
  players[i].faceUp.push(c)
  render()
  nextTurn()
}
function ring(i) {
  if (!started) return
  if (players[i].eliminated) return
  const counts = topCounts()
  const fruitKey = anyFive(counts)
  if (fruitKey) {
    const pool = []
    players.forEach(p => { while (p.faceUp.length) pool.push(p.faceUp.pop()) })
    while (penaltyPile.length) pool.push(penaltyPile.pop())
    shuffle(pool)
    players[i].deck.push(...pool)
    setMessage(`${players[i].name}가 벨 성공! 모두 획득`)
    currentTurn = i
    endBellRace()
    render()
    scheduleAIFip()
    checkElims()
    checkWin()
    return
  }
  wrongRingPenalty(i)
}
function endBellRace() {
  bellRaceActive = false
  bellRaceTimeouts.forEach(t => clearTimeout(t))
  bellRaceTimeouts = []
}
function wrongRingPenalty(i) {
  const p = players[i]
  if (p.deck.length) penaltyPile.push(p.deck.shift())
  else if (p.faceUp.length) penaltyPile.push(p.faceUp.pop())
  setMessage(`${p.name}가 잘못 눌러 패널티 1장 추가`)
  render()
  checkElims()
  checkWin()
}
function checkElims() {
  players.forEach(p => { if (!p.deck.length && !p.faceUp.length) p.eliminated = true })
}
function alivePlayers() {
  return players.filter(p => !p.eliminated && (p.deck.length || p.faceUp.length))
}
function checkWin() {
  const alive = alivePlayers()
  if (alive.length === 1) {
    setMessage(`${alive[0].name} 승리`)
    started = false
  }
}
function nextTurn() {
  let tries = 0
  while (tries < players.length) {
    currentTurn = (currentTurn + 1) % players.length
    const p = players[currentTurn]
    if (!p.eliminated) break
    tries++
  }
  render()
  scheduleAIFip()
}
function scheduleAIFip() {
  if (aiFlipTimer) clearTimeout(aiFlipTimer)
  if (!started) return
  const p = players[currentTurn]
  if (!p) return
  if (bellRaceActive) return
  if (p.isAI && !p.eliminated) {
    const delay = 500 + Math.random() * 800
    aiFlipTimer = setTimeout(() => { aiFlipTimer = null; flip(currentTurn) }, delay)
  }
}
function setMessage(t) {
  const el = document.getElementById("message")
  el.textContent = t
}
function render() {
  players.forEach((p, i) => {
    const deckEl = document.querySelector(`.deckCount[data-i="${i}"]`)
    if (deckEl) deckEl.textContent = p.deck.length
    const cardEl = document.getElementById(`card-${i}`)
    const flipBtn = document.querySelector(`.flip[data-i="${i}"]`)
    if (cardEl) {
      if (p.faceUp.length) {
        const c = p.faceUp[p.faceUp.length - 1]
        cardEl.style.display = "grid"
        cardEl.style.background = c.color
        cardEl.style.borderColor = "#111"
        cardEl.textContent = `${c.emoji} × ${c.count}`
      } else {
        cardEl.style.display = "none"
        cardEl.textContent = ""
      }
    }
    if (flipBtn) flipBtn.disabled = !started || bellRaceActive || p.eliminated || i !== currentTurn
  })
  const turnLabel = document.getElementById("turnLabel")
  turnLabel.textContent = started ? players[currentTurn].name : "-"
  const penaltySize = document.getElementById("penaltySize")
  penaltySize.textContent = penaltyPile.length
  maybeStartBellRace()
}
function maybeStartBellRace() {
  if (!started) return
  if (bellRaceActive) return
  const fruitKey = anyFive(topCounts())
  if (fruitKey) {
    bellRaceActive = true
    bellRaceTimeouts = []
    players.forEach((p, i) => {
      if (p.isAI && !p.eliminated) {
        const delay = aiBellMinMs + Math.random() * (aiBellMaxMs - aiBellMinMs)
        const t = setTimeout(() => { if (bellRaceActive && started) ring(i) }, delay)
        bellRaceTimeouts.push(t)
      }
    })
  }
}
document.getElementById("startBtn").addEventListener("click", startGame)
document.getElementById("bellBtn").addEventListener("click", () => { if (!started) return; ring(0) })
document.addEventListener("keydown", e => { if (!started) return; if (e.code === "Space") ring(0) })