
const games = [
  {id:1, name:"Turbo Racing", category:"Racing", emoji:"🏎️", bg:"#ffe0ce"},
  {id:2, name:"Space Battle", category:"Action", emoji:"🚀", bg:"#dcdcff"},
  {id:3, name:"Brain Master", category:"Puzzle", emoji:"🧩", bg:"#d5f5df"},
  {id:4, name:"Football Stars", category:"Sports", emoji:"⚽", bg:"#fff0bd"},
  {id:5, name:"Jungle Quest", category:"Adventure", emoji:"🌴", bg:"#c8f3dd"},
  {id:6, name:"Pixel World", category:"Arcade", emoji:"👾", bg:"#f3d4ff"},
  {id:7, name:"Drift Legends", category:"Racing", emoji:"🏁", bg:"#ffd6df"},
  {id:8, name:"Magic Blocks", category:"Puzzle", emoji:"💎", bg:"#d2edff"}
];

let selectedCategory = "All";
let favorites = [];
let showingFavorites = false;
let timer = null;
let score = 0;
let seconds = 10;

const grid = document.getElementById("gameGrid");
const searchInput = document.getElementById("searchInput");
const categoryList = document.getElementById("categoryList");
const gameCount = document.getElementById("gameCount");
const sectionTitle = document.getElementById("sectionTitle");
const emptyMessage = document.getElementById("emptyMessage");
const modal = document.getElementById("gameModal");
const gameScreen = document.getElementById("gameScreen");

function renderGames() {
  const query = searchInput.value.toLowerCase().trim();

  const filtered = games.filter(game => {
    const matchesCategory =
      selectedCategory === "All" ||
      game.category === selectedCategory;

    const matchesSearch =
      game.name.toLowerCase().includes(query) ||
      game.category.toLowerCase().includes(query);

    const matchesFavorite =
      !showingFavorites || favorites.includes(game.id);

    return matchesCategory && matchesSearch && matchesFavorite;
  });

  grid.innerHTML = filtered.map(game => `
    <article class="game-card">
      <div class="game-art" style="background:${game.bg}">
        <span>${game.emoji}</span>
      </div>
      <div class="game-info">
        <h3>${game.name}</h3>
        <p>${game.category} · Free to play</p>
        <div class="game-actions">
          <button class="play-btn" data-play="${game.id}">
            Play Now →
          </button>
          <button class="favorite-btn ${favorites.includes(game.id) ? "saved" : ""}"
            data-favorite="${game.id}"
            aria-label="Save ${game.name}">
            ${favorites.includes(game.id) ? "♥" : "♡"}
          </button>
        </div>
      </div>
    </article>
  `).join("");

  gameCount.textContent = `${filtered.length} GAMES`;
  sectionTitle.textContent = showingFavorites
    ? "Your Saved Games"
    : selectedCategory === "All"
      ? "Popular Games"
      : selectedCategory + " Games";

  emptyMessage.hidden = filtered.length !== 0;
}

categoryList.addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  selectedCategory = button.dataset.category;
  showingFavorites = false;

  document.querySelectorAll(".category").forEach(item => {
    item.classList.toggle("active", item === button);
  });

  renderGames();
});

searchInput.addEventListener("input", renderGames);

document.getElementById("favoritesBtn").addEventListener("click", () => {
  showingFavorites = !showingFavorites;
  selectedCategory = "All";

  document.querySelectorAll(".category").forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.category === "All"
    );
  });

  renderGames();
  document.getElementById("games").scrollIntoView();
});

grid.addEventListener("click", event => {
  const favoriteButton = event.target.closest("[data-favorite]");
  const playButton = event.target.closest("[data-play]");

  if (favoriteButton) {
    const id = Number(favoriteButton.dataset.favorite);

    if (favorites.includes(id)) {
      favorites = favorites.filter(item => item !== id);
    } else {
      favorites.push(id);
    }

    renderGames();
  }

  if (playButton) {
    const game = games.find(
      item => item.id === Number(playButton.dataset.play)
    );

    openGame(game);
  }
});

function openGame(game) {
  stopGame();
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");

  gameScreen.innerHTML = `
    <div style="font-size:55px">${game.emoji}</div>
    <span class="eyebrow">${game.category} GAME</span>
    <h2>${game.name}</h2>
    <p>Try our PlayNova mini-game demo!</p>
    <p>Click the button as many times as possible in 10 seconds.</p>
    <div class="score" id="score">Score: 0</div>
    <p id="timerText">Time: 10 seconds</p>
    <button class="demo-button" id="startGame">Start Game</button>
    <button class="demo-button" id="tapGame" hidden>CLICK ME! 🎯</button>
    <p id="gameMessage">Ready when you are!</p>
  `;

  document.getElementById("startGame").addEventListener("click", startGame);
}

function startGame() {
  stopGame();
  score = 0;
  seconds = 10;

  const startButton = document.getElementById("startGame");
  const tapButton = document.getElementById("tapGame");
  const scoreText = document.getElementById("score");
  const timerText = document.getElementById("timerText");
  const message = document.getElementById("gameMessage");

  startButton.hidden = true;
  tapButton.hidden = false;
  message.textContent = "Go! Go! Go!";

  tapButton.addEventListener("click", () => {
    if (seconds <= 0) return;
    score++;
    scoreText.textContent = "Score: " + score;
  });

  timerText.textContent = "Time: 10 seconds";

  timer = setInterval(() => {
    seconds--;
    timerText.textContent = "Time: " + seconds + " seconds";

    if (seconds <= 0) {
      stopGame();
      tapButton.hidden = true;
      startButton.hidden = false;
      startButton.textContent = "Play Again";
      message.textContent = "Time's up! Your final score: " + score;
    }
  }, 1000);
}

function stopGame() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function closeGame() {
  stopGame();
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

document.getElementById("closeModal").addEventListener("click", closeGame);

modal.addEventListener("click", event => {
  if (event.target === modal) closeGame();
});

renderGames();
