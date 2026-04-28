var candyColors = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple"];
var gameBoard = [];
var boardRows = 9;
var boardColumns = 9;
var currentScore = 0;
var selectedTile;
var targetTile;

var difficultySettings = {
    easy: { moves: 30, time: 120, targetScore: 1000, name: "Easy" },
    medium: { moves: 25, time: 90, targetScore: 2000, name: "Medium" },
    hard: { moves: 20, time: 60, targetScore: 3500, name: "Hard" }
};

var highScores = {
    easy: localStorage.getItem("candyCrushHighScore_easy") ? parseInt(localStorage.getItem("candyCrushHighScore_easy")) : 0,
    medium: localStorage.getItem("candyCrushHighScore_medium") ? parseInt(localStorage.getItem("candyCrushHighScore_medium")) : 0,
    hard: localStorage.getItem("candyCrushHighScore_hard") ? parseInt(localStorage.getItem("candyCrushHighScore_hard")) : 0
};

var chosenDifficulty = "easy";
var movesRemaining;
var timeRemaining;
var gameTimer;
var isGameActive = true;

// game state stuff
var currentGameState = "idle";
var cascadeCount = 0;
var maxCascades = 30;

// animation queue stuff
var queuedAnimations = [];
var isPlayingAnimation = false;
var animationDuration = 300;

// audio context for sound effects
var soundContext = null;

function initAudio() {
    if (!soundContext) {
        soundContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return soundContext;
}

// play crush sound effect
function playCrushSound(crushCount) {
    crushCount = crushCount || 3;
    try {
        var ctx = initAudio();
        if (ctx.state === 'suspended') ctx.resume();
        var baseFreq = 300 + Math.random() * 200;
        var duration = 0.1 + (crushCount * 0.02);
        
        for (var i = 0; i < Math.min(crushCount, 5); i++) {
            var osc = ctx.createOscillator();
            var gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.setValueAtTime(baseFreq + (i * 100), ctx.currentTime + i * 0.05);
            osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, ctx.currentTime + i * 0.05 + duration);
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.05);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.05 + duration);
            osc.start(ctx.currentTime + i * 0.05);
            osc.stop(ctx.currentTime + i * 0.05 + duration);
        }
    } catch (e) {}
}

// play special candy sound
function playSpecialSound() {
    try {
        var ctx = initAudio();
        if (ctx.state === 'suspended') ctx.resume();
        
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2);
        osc.type = 'square';
        
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
}

// tile class to represent each candy on board
class Tile {
    constructor(row, col, color, type) {
        type = type || "normal";
        this.row = row;
        this.col = col;
        this.color = color;
        this.type = type;
        this.element = null;
    }
    
    getId() {
        return this.row + "-" + this.col;
    }
    
    isBlank() {
        return this.color === "blank";
    }
    
    isSpecial() {
        return this.type !== "normal";
    }
}

// animation controller class
class AnimationController {
    // animate clear effect
    static async animateClear(tilesToAnimate) {
        var promises = tilesToAnimate.map(function(tile) {
            return new Promise(function(resolve) {
                if (tile.element) {
                    tile.element.classList.add('candy-clear');
                    setTimeout(function() {
                        tile.element.classList.remove('candy-clear');
                        resolve();
                    }, animationDuration);
                } else {
                    resolve();
                }
            });
        });
        await Promise.all(promises);
    }
    
    // animate fall effect
    static async animateFall(board) {
        var promises = [];
        for (var c = 0; c < boardColumns; c++) {
            var writeRow = boardRows - 1;
            for (var r = boardRows - 1; r >= 0; r--) {
                if (!board[r][c].isBlank()) {
                    if (r !== writeRow && !board[writeRow][c].element.classList.contains('candy-fall')) {
                        var tile = board[r][c];
                        var distance = (writeRow - r) * 50;
                        promises.push(new Promise(function(resolve) {
                            tile.element.classList.add('candy-fall');
                            tile.element.style.transform = "translateY(" + distance + "px)";
                            setTimeout(function() {
                                tile.element.style.transform = 'translateY(0)';
                                setTimeout(function() {
                                    tile.element.classList.remove('candy-fall');
                                    resolve();
                                }, 300);
                            }, 10);
                        }));
                    }
                    writeRow--;
                }
            }
        }
        await Promise.all(promises);
    }
    
    // animate fall with distances
    static async animateFallWithDistances(fallDistances) {
        var promises = fallDistances.map(function(obj) {
            var tile = obj.tile;
            var distance = obj.distance;
            return new Promise(function(resolve) {
                if (tile.element) {
                    tile.element.classList.add('candy-fall');
                    tile.element.style.transform = "translateY(" + distance + "px)";
                    setTimeout(function() {
                        tile.element.style.transform = 'translateY(0)';
                        setTimeout(function() {
                            tile.element.classList.remove('candy-fall');
                            resolve();
                        }, 300);
                    }, 10);
                } else {
                    resolve();
                }
            });
        });
        await Promise.all(promises);
    }
    
    // animate create effect
    static async animateCreate(tiles) {
        var promises = tiles.map(function(tile) {
            return new Promise(function(resolve) {
                if (tile.element) {
                    tile.element.classList.add('candy-create');
                    setTimeout(function() {
                        tile.element.classList.remove('candy-create');
                        resolve();
                    }, animationDuration);
                } else {
                    resolve();
                }
            });
        });
        await Promise.all(promises);
    }
    
    // animate swap effect
    static async animateSwap(tile1, tile2) {
        return new Promise(function(resolve) {
            tile1.element.classList.add('candy-swap');
            tile2.element.classList.add('candy-swap');
            setTimeout(function() {
                tile1.element.classList.remove('candy-swap');
                tile2.element.classList.remove('candy-swap');
                resolve();
            }, 200);
        });
    }
}

// init game when page loads
window.onload = function() {
    startLevel('easy', true);
    document.addEventListener('click', function() { initAudio(); }, { once: true });
    document.addEventListener('touchstart', function() { initAudio(); }, { once: true });
};

// start a new level
function startLevel(difficulty, resetScore = true) {
    if (gameTimer) clearInterval(gameTimer);
    chosenDifficulty = difficulty;
    gameBoard = [];
    if (resetScore) {
        currentScore = 0;
    }
    isGameActive = true;
    currentGameState = "idle";
    cascadeCount = 0;
    queuedAnimations = [];
    isPlayingAnimation = false;
    
    var boardElement = document.getElementById("board");
    if (boardElement) boardElement.innerHTML = "";
    
    movesRemaining = difficultySettings[chosenDifficulty].moves;
    timeRemaining = difficultySettings[chosenDifficulty].time;
    updateUI();
    startTimer();
    createBoard();
}

    // update UI elements
    function updateUI() {
        var movesElem = document.getElementById("moves");
        var timeElem = document.getElementById("time");
        var levelElem = document.getElementById("level");
        var scoreElem = document.getElementById("score");
        var targetElem = document.getElementById("target");
        var highScoreElem = document.getElementById("highScore");
        if (movesElem) movesElem.innerText = movesRemaining;
        if (timeElem) timeElem.innerText = timeRemaining;
        if (levelElem) levelElem.innerText = difficultySettings[chosenDifficulty].name;
        if (scoreElem) scoreElem.innerText = currentScore;
        if (targetElem) targetElem.innerText = difficultySettings[chosenDifficulty].targetScore;
        if (highScoreElem) highScoreElem.innerText = highScores[chosenDifficulty];
    }

// start game timer
function startTimer() {
    clearInterval(gameTimer);
    gameTimer = setInterval(function() {
        if (!isGameActive) return;
        timeRemaining--;
        updateUI();
        if (timeRemaining <= 0) { endGame("Time Up!"); }
    }, 1000);
}

// create game board
function createBoard() {
    for (var r = 0; r < boardRows; r++) {
        var row = [];
        for (var c = 0; c < boardColumns; c++) {
            var tile = new Tile(r, c, randomCandy());
            var element = createTileElement(tile);
            document.getElementById("board").append(element);
            tile.element = element;
            row.push(tile);
        }
        gameBoard.push(row);
    }
    setTimeout(function() { clearInitialMatches(); }, 100);
}

// create tile element
function createTileElement(tile) {
    var element = document.createElement("img");
    element.id = tile.getId();
    element.draggable = true;
    element.src = getImage(tile.color, tile.type);
    
    element.addEventListener("dragstart", function(e) {
        if (!isGameActive || currentGameState !== "idle") {
            e.preventDefault();
            return false;
        }
        selectedTile = tile;
    });
    
    element.addEventListener("dragover", function(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
    });
    
    element.addEventListener("drop", function(e) {
        e.preventDefault();
        targetTile = tile;
    });
    
    element.addEventListener("dragend", function() {
        if (!isGameActive || currentGameState !== "idle" || !selectedTile || !targetTile) return;
        handleSwap(selectedTile, targetTile);
    });
    
    return element;
}

// update tile element image
function updateTileElement(tile) {
    if (tile.element) {
        if (!tile.isBlank()) {
            tile.element.src = getImage(tile.color, tile.type);
        } else {
            tile.element.src = "./images/blank.png";
        }
    }
}

// get image path for candy
function getImage(color, type) {
    if (color === "blank") return "./images/blank.png";
    if (type === "choco") return "./images/Choco.png";
    if (type === "striped-h") return "./images/" + color + "-Striped-Horizontal.png";
    if (type === "striped-v") return "./images/" + color + "-Striped-Vertical.png";
    if (type === "wrapped") return "./images/" + color + "-Wrapped.png";
    return "./images/" + color + ".png";
}

// get random candy color
function randomCandy() {
    return candyColors[Math.floor(Math.random() * candyColors.length)];
}

// clear initial matches on board setup
function clearInitialMatches() {
    var matches = findAllMatches();
    if (matches.length > 0) {
        matches.forEach(function(match) {
            match.forEach(function(tile) {
                tile.color = "blank";
                tile.type = "normal";
                updateTileElement(tile);
            });
        });
        setTimeout(function() {
            applyGravity();
            refillBoard();
            clearInitialMatches();
        }, 150);
    }
}

// find all matches on board
function findAllMatches() {
    var allMatches = [];
    
    // check horizontal matches
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns - 2; c++) {
            var tile = gameBoard[r][c];
            if (tile.isBlank()) continue;
            
            var match = [tile];
            var nextC = c + 1;
            while (nextC < boardColumns && !gameBoard[r][nextC].isBlank() && gameBoard[r][nextC].color === tile.color) {
                match.push(gameBoard[r][nextC]);
                nextC++;
            }
            if (match.length >= 3) {
                match.orientation = "horizontal";
                match.sort(function(a, b) { return a.col - b.col; });
                allMatches.push(match);
                c = nextC - 1;
            }
        }
    }
    
    // check vertical matches
    for (var c = 0; c < boardColumns; c++) {
        for (var r = 0; r < boardRows - 2; r++) {
            var tile = gameBoard[r][c];
            if (tile.isBlank()) continue;
            
            var match = [tile];
            var nextR = r + 1;
            while (nextR < boardRows && !gameBoard[nextR][c].isBlank() && gameBoard[nextR][c].color === tile.color) {
                match.push(gameBoard[nextR][c]);
                nextR++;
            }
            if (match.length >= 3) {
                match.orientation = "vertical";
                match.sort(function(a, b) { return a.row - b.row; });
                allMatches.push(match);
                r = nextR - 1;
            }
        }
    }
    
    // check L/T shapes
    var ltShapes = findIntersectionShapes(allMatches);
    if (ltShapes.length > 0) {
        var finalMatches = ltShapes.slice(); // Copy L/T shapes
        
        var ltTiles = new Set();
        ltShapes.forEach(function(shape) {
            shape.forEach(function(tile) { ltTiles.add(tile.getId()); });
        });
        
        allMatches.forEach(function(match) {
            var overlapsWithLT = match.some(function(tile) { return ltTiles.has(tile.getId()); });
            if (!overlapsWithLT) { 
                finalMatches.push(match); 
            }
        });
        return finalMatches;
    }
    
    return allMatches;
}

// find L/T shapes from intersection of matches
function findIntersectionShapes(matches) {
    var horizontalMatches = matches.filter(function(m) { return m.orientation === "horizontal"; });
    var verticalMatches = matches.filter(function(m) { return m.orientation === "vertical"; });
    var intersectionShapes = [];
    var processedIntersections = new Set();
    
    horizontalMatches.forEach(function(hMatch) {
        verticalMatches.forEach(function(vMatch) {
            var commonTiles = [];
            for (var hTile of hMatch) {
                for (var vTile of vMatch) {
                    if (hTile.getId() === vTile.getId()) {
                        commonTiles.push(hTile);
                        break;
                    }
                }
            }
            if (commonTiles.length > 0) {
                var commonTile = commonTiles[0];
                if (processedIntersections.has(commonTile.getId())) { return; }
                processedIntersections.add(commonTile.getId());
                
                var combinedShape = [];
                var seen = new Set();
                hMatch.forEach(function(tile) {
                    if (!seen.has(tile.getId())) {
                        combinedShape.push(tile);
                        seen.add(tile.getId());
                    }
                });
                vMatch.forEach(function(tile) {
                    if (!seen.has(tile.getId())) {
                        combinedShape.push(tile);
                        seen.add(tile.getId());
                    }
                });
                combinedShape.isLorT = true;
                combinedShape.intersectionTile = commonTile;
                intersectionShapes.push(combinedShape);
            }
        });
    });
    
    return intersectionShapes;
}

// analyze match type
function analyzeMatch(match) {
    if (match.isLorT) { return { type: "L/T", length: match.length }; }
    if (match.length >= 5) { return { type: "5-row", orientation: match.orientation }; }
    if (match.length === 4) { return { type: "4-row", orientation: match.orientation }; }
    if (match.length === 3) { return { type: "3-row", orientation: match.orientation }; }
    return { type: "unknown", length: match.length };
}

// handle tile swap
async function handleSwap(tile1, tile2) {
    var r1 = tile1.row, c1 = tile1.col;
    var r2 = tile2.row, c2 = tile2.col;
    
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) {
        resetDrag();
        return;
    }
    
    currentGameState = "swapping";
    await AnimationController.animateSwap(tile1, tile2);
    swapTiles(tile1, tile2);
    
    var hasMatch = checkBoardForMatches();
    var specialsInvolved = [];
    if (tile1.type !== "normal") specialsInvolved.push(tile1);
    if (tile2.type !== "normal") specialsInvolved.push(tile2);
    
    // If no regular match AND no special candies are involved, swap back
    if (!hasMatch && specialsInvolved.length === 0) {
        swapTiles(tile1, tile2);
        currentGameState = "idle";
        resetDrag();
        return;
    }
    
    // Process the valid swap (either has match or involves special candies)
    movesRemaining--;
    updateUI();
    if (movesRemaining <= 0) {
        currentGameState = "checking";
        setTimeout(function() {
            if (!checkWinCondition()) { endGame("No Moves Left!"); }
        }, 300);
    }
    
    // Activate special candies if involved
    if (specialsInvolved.length > 0) {
        currentGameState = "activating";
        activateSpecialCombination(specialsInvolved, tile1, tile2);
        playSpecialSound();
    }
    
    resetDrag();
    setTimeout(function() { processCascade(); }, 200);
}

// swap two tiles
function swapTiles(tile1, tile2) {
    var tempColor = tile1.color;
    var tempType = tile1.type;
    tile1.color = tile2.color;
    tile1.type = tile2.type;
    tile2.color = tempColor;
    tile2.type = tempType;
    updateTileElement(tile1);
    updateTileElement(tile2);
}

// reset drag variables
function resetDrag() {
    selectedTile = null;
    targetTile = null;
}

// activate special combination
function activateSpecialCombination(specials, tile1, tile2) {
    if (specials.length === 2) {
        activateSpecialCombo(specials[0], specials[1]);
        specials.forEach(function(t) {
            t.color = "blank";
            t.type = "normal";
        });
    } else if (specials.length === 1) {
        var special = specials[0];
        var otherTile = (special === tile1) ? tile2 : tile1;
        
        if (special.type === "choco") {
            var targetColor = otherTile.color;
            activateSpecial(special, targetColor);
        } else {
            activateSpecial(special);
        }
        
        special.color = "blank";
        special.type = "normal";
    }
}

// activate special combo
function activateSpecialCombo(special1, special2) {
    let type1 = special1.type;
    let type2 = special2.type;

    // 🍫 + 🍫
    if (type1 === "choco" && type2 === "choco") {
        clearAllCandies();
        currentScore += 500;
        return;
    }

    // 🍫 + ⚡
    if (type1 === "choco" && (type2 === "striped-h" || type2 === "striped-v")) {
        let striped = special2;
        let targetColor = striped.color;   
        removeAllColor(targetColor, "striped-" + (striped.type === "striped-h" ? "v" : "h"));
        currentScore += 300;
        return;
    }

    if (type2 === "choco" && (type1 === "striped-h" || type1 === "striped-v")) {
        let striped = special1;
        let targetColor = striped.color;   
        removeAllColor(targetColor, "striped-" + (striped.type === "striped-h" ? "v" : "h"));
        currentScore += 300;
        return;
    }

    // 🍫 + 💣
    if (type1 === "choco" && type2 === "wrapped") {
        let targetColor = special2.color;   
        removeAllColor(targetColor, "wrapped");
        currentScore += 300;
        return;
    }

    if (type2 === "choco" && type1 === "wrapped") {
        let targetColor = special1.color;   
        removeAllColor(targetColor, "wrapped");
        currentScore += 300;
        return;
    }

    // ⚡ + 💣
    if ((type1 === "striped-h" || type1 === "striped-v") && type2 === "wrapped") {
        clearStripedWrappedCombo(special1, special2);
        currentScore += 250;
        return;
    }

    if ((type2 === "striped-h" || type2 === "striped-v") && type1 === "wrapped") {
        clearStripedWrappedCombo(special2, special1);
        currentScore += 250;
        return;
    }

    // ⚡ + ⚡
    if ((type1.includes("striped")) && (type2.includes("striped"))) {
        activateSpecial(special1);
        activateSpecial(special2);
        currentScore += 200;
        return;
    }

    // 💣 + 💣
    if (type1 === "wrapped" && type2 === "wrapped") {
        activateSpecial(special1);
        activateSpecial(special2);
        currentScore += 200;
        return;
    }

    // default
    activateSpecial(special1);
    activateSpecial(special2);
    score += 100;
}

// clear all candies
function clearAllCandies() {
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) {
            if (!gameBoard[r][c].isBlank()) {
                gameBoard[r][c].color = "blank";
                gameBoard[r][c].type = "normal";
            }
        }
    }
}

// clear striped wrapped combo
function clearStripedWrappedCombo(striped, wrapped) {
    activateSpecial(striped);
    activateSpecial(wrapped);
}

// activate special candy
function activateSpecial(tile, targetColor) {
    if (tile.isBlank()) return;
    
    switch(tile.type) {
        case "striped-h": 
            clearEntireRow(tile); 
            currentScore += 10 * (boardColumns - 2); 
            break;
        case "striped-v": 
            clearEntireColumn(tile); 
            currentScore += 10 * (boardRows - 2); 
            break;
        case "wrapped": 
            explode3x3(tile); 
            currentScore += 80; 
            break;
        case "choco": 
            var colorToRemove = targetColor || tile.color;
            if (colorToRemove && colorToRemove !== "blank") { removeAllColor(colorToRemove); }
            break;
    }
}

// clear entire row
function clearEntireRow(tile) {
    for (var c = 0; c < boardColumns; c++) {
        var t = gameBoard[tile.row][c];
        if (!t.isBlank()) {
            t.color = "blank";
            t.type = "normal";
        }
    }
}

// clear entire column
function clearEntireColumn(tile) {
    for (var r = 0; r < boardRows; r++) {
        var t = gameBoard[r][tile.col];
        if (!t.isBlank()) {
            t.color = "blank";
            t.type = "normal";
        }
    }
}

// explode 3x3 area
function explode3x3(tile) {
    for (var i = -1; i <= 1; i++) {
        for (var j = -1; j <= 1; j++) {
            var nr = tile.row + i;
            var nc = tile.col + j;
            if (nr >= 0 && nr < boardRows && nc >= 0 && nc < boardColumns) {
                var t = gameBoard[nr][nc];
                if (!t.isBlank()) {
                    t.color = "blank";
                    t.type = "normal";
                }
            }
        }
    }
}

// remove all candies of certain color
function removeAllColor(color, convertTo) {
    if (!color || color === "blank") { return; }
    
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) {
            var tile = gameBoard[r][c];
            if (tile.color === color && !tile.isBlank()) {
                if (convertTo && tile.type === "normal") {
                    tile.type = convertTo;
                } else {
                    tile.color = "blank";
                    tile.type = "normal";
                }
                currentScore += 20;
            }
        }
    }
}

// process cascade after match
async function processCascade() {
    if (!isGameActive) return;
    
    cascadeCount++;
    if (cascadeCount > maxCascades) {
        currentGameState = "idle";
        cascadeCount = 0;
        return;
    }
    
    currentGameState = "checking";
    var allMatches = findAllMatches();
    
    if (allMatches.length === 0) {
        var hasBlankTiles = false;
        for (var r = 0; r < boardRows; r++) {
            for (var c = 0; c < boardColumns; c++) {
                if (gameBoard[r][c].isBlank()) { hasBlankTiles = true; break; }
            }
            if (hasBlankTiles) break;
        }
        
        if (hasBlankTiles) {
            currentGameState = "falling";
            applyGravity();
            for (var r = 0; r < boardRows; r++) {
                for (var c = 0; c < boardColumns; c++) { updateTileElement(gameBoard[r][c]); }
            }
            refillBoard();
            for (var r = 0; r < boardRows; r++) {
                for (var c = 0; c < boardColumns; c++) { updateTileElement(gameBoard[r][c]); }
            }
            setTimeout(function() { processCascade(); }, animationDuration);
        } else {
            currentGameState = "idle";
            cascadeCount = 0;
            setTimeout(function() {
                if (currentGameState === "idle" && isGameActive) { checkGameOver(); }
            }, 100);
        }
        return;
    }
    
    currentGameState = "activating";
    var tilesToClear = new Set();
    var createdSpecials = [];
    var processedTiles = new Set();
    var existingSpecialsInMatches = [];
    
    allMatches.forEach(function(match) {
        var alreadyProcessed = match.some(function(tile) { return processedTiles.has(tile.getId()); });
        if (alreadyProcessed && match.length <= 3) { return; }
        
        var info = analyzeMatch(match);
        var specialTile = null;
        
        var existingSpecial = null;
        match.forEach(function(tile) {
            if (tile.isSpecial() && !existingSpecial) { existingSpecial = tile; }
        });
        
        if (existingSpecial) { existingSpecialsInMatches.push(existingSpecial); }
        
        // create special candy based on match type
        if (!existingSpecial) {
            if (info.type === "5-row") {
                specialTile = findCenterTile(match);
                if (specialTile.type === "normal") { specialTile.type = "choco"; }
                currentScore += 100;
            } else if (info.type === "L/T") {
                specialTile = match.intersectionTile;
                if (!specialTile) { specialTile = findCenterTile(match); }
                if (specialTile.type === "normal") { specialTile.type = "wrapped"; }
                currentScore += 60;
            } else if (info.type === "4-row") {
                specialTile = findCenterTile(match);
                if (specialTile.type === "normal") { specialTile.type = (info.orientation === "horizontal") ? "striped-h" : "striped-v"; }
                currentScore += 60;
            } else { currentScore += 30; }
        } else { currentScore += 30; }
        
        match.forEach(function(tile) {
            if (tile !== specialTile && tile !== existingSpecial && !createdSpecials.includes(tile) && !existingSpecialsInMatches.includes(tile)) {
                tilesToClear.add(tile);
            }
            processedTiles.add(tile.getId());
        });
        
        if (specialTile && !createdSpecials.includes(specialTile)) {
            createdSpecials.push(specialTile);
            playSpecialSound();
        }
    });
    
    // activate existing specials
    if (existingSpecialsInMatches.length > 0) {
        existingSpecialsInMatches.forEach(function(tile) {
            activateSpecial(tile);
            tilesToClear.add(tile);
        });
        playSpecialSound();
    }
    
    // collect all blank tiles
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) {
            if (gameBoard[r][c].isBlank() && !tilesToClear.has(gameBoard[r][c])) {
                tilesToClear.add(gameBoard[r][c]);
            }
        }
    }
    
    // animate clear
    var tilesArray = Array.from(tilesToClear);
    if (tilesArray.length > 0) {
        await AnimationController.animateClear(tilesArray);
        playCrushSound(tilesArray.length);
    }
    
    // clear tiles
    tilesToClear.forEach(function(tile) {
        tile.color = "blank";
        tile.type = "normal";
    });
    
    createdSpecials.forEach(function(tile) { updateTileElement(tile); });
    tilesToClear.forEach(function(tile) { updateTileElement(tile); });
    updateUI();
    
    // calculate fall distances
    var fallDistances = [];
    for (var c = 0; c < boardColumns; c++) {
        var writeRow = boardRows - 1;
        for (var r = boardRows - 1; r >= 0; r--) {
            if (!gameBoard[r][c].isBlank()) {
                if (r !== writeRow) {
                    var distance = (writeRow - r) * 50;
                    fallDistances.push({ tile: gameBoard[r][c], distance: distance, targetRow: writeRow });
                }
                writeRow--;
            }
        }
    }
    
    applyGravity();
    
    if (fallDistances.length > 0) { await AnimationController.animateFallWithDistances(fallDistances); }
    
    // update visuals after gravity
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) { updateTileElement(gameBoard[r][c]); }
    }
    
    refillBoard();
    
    // update new tiles
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) { updateTileElement(gameBoard[r][c]); }
    }
    
    setTimeout(function() { processCascade(); }, animationDuration);
}

// find center tile of match
function findCenterTile(match) {
    match.sort(function(a, b) { return a.row - b.row || a.col - b.col; });
    return match[Math.floor(match.length / 2)];
}

// apply gravity
function applyGravity() {
    for (var c = 0; c < boardColumns; c++) {
        var writeRow = boardRows - 1;
        for (var r = boardRows - 1; r >= 0; r--) {
            if (!gameBoard[r][c].isBlank()) {
                if (r !== writeRow) {
                    gameBoard[writeRow][c].color = gameBoard[r][c].color;
                    gameBoard[writeRow][c].type = gameBoard[r][c].type;
                    updateTileElement(gameBoard[writeRow][c]);
                    
                    gameBoard[r][c].color = "blank";
                    gameBoard[r][c].type = "normal";
                    updateTileElement(gameBoard[r][c]);
                }
                writeRow--;
            }
        }
    }
}

// refill board with new candies
function refillBoard() {
    var newTiles = [];
    for (var c = 0; c < boardColumns; c++) {
        for (var r = 0; r < boardRows; r++) {
            if (gameBoard[r][c].isBlank()) {
                gameBoard[r][c].color = randomCandy();
                gameBoard[r][c].type = "normal";
                updateTileElement(gameBoard[r][c]);
                newTiles.push(gameBoard[r][c]);
            }
        }
    }
    return newTiles;
}

// check if board has matches
function checkBoardForMatches() {
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns - 2; c++) {
            if (!gameBoard[r][c].isBlank() && gameBoard[r][c].color === gameBoard[r][c+1].color && gameBoard[r][c].color === gameBoard[r][c+2].color) {
                return true;
            }
        }
    }
    for (var c = 0; c < boardColumns; c++) {
        for (var r = 0; r < boardRows - 2; r++) {
            if (!gameBoard[r][c].isBlank() && gameBoard[r][c].color === gameBoard[r+1][c].color && gameBoard[r][c].color === gameBoard[r+2][c].color) {
                return true;
            }
        }
    }
    return false;
}

// check if valid moves exist
function hasValidMoves() {
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) {
            if (c + 1 < boardColumns && wouldCreateMatch(gameBoard[r][c], gameBoard[r][c+1])) return true;
            if (r + 1 < boardRows && wouldCreateMatch(gameBoard[r][c], gameBoard[r+1][c])) return true;
        }
    }
    return false;
}

// check if swap would create match
function wouldCreateMatch(tile1, tile2) {
    if (tile1.isBlank() || tile2.isBlank()) return false;
    
    var tempColor1 = tile1.color, tempType1 = tile1.type;
    var tempColor2 = tile2.color, tempType2 = tile2.type;
    
    tile1.color = tempColor2; tile1.type = tempType2;
    tile2.color = tempColor1; tile2.type = tempType1;
    
    var hasMatch = checkBoardForMatches();
    
    tile1.color = tempColor1; tile1.type = tempType1;
    tile2.color = tempColor2; tile2.type = tempType2;
    
    return hasMatch;
}

// shuffle board
function shuffleBoard() {
    currentGameState = "falling";
    for (var r = 0; r < boardRows; r++) {
        for (var c = 0; c < boardColumns; c++) {
            gameBoard[r][c].color = randomCandy();
            gameBoard[r][c].type = "normal";
            updateTileElement(gameBoard[r][c]);
        }
    }
    setTimeout(function() { processCascade(); }, 100);
}

// check win condition
    function checkWinCondition() {
        var targetScore = difficultySettings[chosenDifficulty].targetScore;
        
        if (currentScore >= targetScore) {
            isGameActive = false;
            currentGameState = "gameover";
            clearInterval(gameTimer);
            
            // Update high score if beaten
            if (currentScore > highScores[chosenDifficulty]) {
                highScores[chosenDifficulty] = currentScore;
                localStorage.setItem("candyCrushHighScore_" + chosenDifficulty, currentScore.toString());
            }
            
            var message = "Congratulations!\n" + difficultySettings[chosenDifficulty].name + " Mode Complete!\nFinal Score: " + currentScore + "\nTarget: " + targetScore;
            
            // Determine next difficulty
            var nextDifficulty;
            if (chosenDifficulty === "easy") {
                nextDifficulty = "medium";
            } else if (chosenDifficulty === "medium") {
                nextDifficulty = "hard";
            } else {
                // If hard is completed, restart hard or show completion
                nextDifficulty = "hard";
                message += "\n\nYou've completed all difficulties!";
            }
            
            message += "\nHigh Score: " + highScores[chosenDifficulty];
            
            setTimeout(function() {
                if (chosenDifficulty !== "hard") {
                    alert(message + "\n\nMoving to " + difficultySettings[nextDifficulty].name + "!");
                    startLevel(nextDifficulty, false); // false = don't reset score - carry over score to next level
                } else {
                    alert(message);
                    // Optionally restart hard level or go back to easy
                    startLevel("easy", true); // true = reset score when restarting
                }
            }, 300);
            
            return true;
        }
        return false;
    }

// check game over
function checkGameOver() {
    if (hasValidMoves()) return;
    if (checkWinCondition()) return;
    
    if (movesRemaining > 0 && timeRemaining > 0) shuffleBoard();
    else endGame("No More Moves!");
}

// end game
    function endGame(msg) {
        if (!isGameActive) return;
        isGameActive = false;
        currentGameState = "gameover";
        clearInterval(gameTimer);
        
        var targetScore = difficultySettings[chosenDifficulty].targetScore;
        
        // Update high score if beaten
        if (currentScore > highScores[chosenDifficulty]) {
            highScores[chosenDifficulty] = currentScore;
            localStorage.setItem("candyCrushHighScore_" + chosenDifficulty, currentScore.toString());
        }
        
        var message = msg + "\nFinal Score: " + currentScore + "\nTarget Score: " + targetScore;
        message += "\nHigh Score: " + highScores[chosenDifficulty];
        
        if (currentScore >= targetScore) { message += "\nYou reached the target!"; }
        else { message += "\nYou didn't reach the target."; }
        
        message += "\n\nTry again?";
        
    setTimeout(function() {
        if (confirm(message)) { startLevel(chosenDifficulty, true); }
    }, 300);
    }