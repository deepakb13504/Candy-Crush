// ==================== GAME CONFIGURATION ====================
var candies = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple"];
var board = [];
var rows = 9;
var columns = 9;
var score = 0;

var currTile;
var otherTile;

// Difficulty configuration
var difficultyConfig = {
    easy: { 
        moves: 30, 
        time: 120, 
        targetScore: 1000, 
        name: "Easy"
    },
    medium: { 
        moves: 25, 
        time: 90, 
        targetScore: 2000, 
        name: "Medium"
    },
    hard: { 
        moves: 20, 
        time: 60, 
        targetScore: 3500, 
        name: "Hard"
    }
};

var currentDifficulty = "easy";
var movesLeft;
var timeLeft;
var timerInterval;
var gameActive = true;

// Enhanced state machine
var gameState = "idle";
var cascadeCounter = 0;
const MAX_CASCADES = 30;

// Animation system
var animationQueue = [];
var isAnimating = false;
const ANIMATION_DURATION = 300; // ms

// ==================== DATA MODEL ====================
class Tile {
    constructor(row, col, color, type = "normal") {
        this.row = row;
        this.col = col;
        this.color = color;
        this.type = type;
        this.element = null;
    }
    
    getId() {
        return `${this.row}-${this.col}`;
    }
    
    isBlank() {
        return this.color === "blank";
    }
    
    isSpecial() {
        return this.type !== "normal";
    }
}

// ==================== ANIMATION SYSTEM ====================
class AnimationController {
    static async animateClear(tiles) {
        let promises = tiles.map(tile => {
            return new Promise(resolve => {
                if (tile.element) {
                    tile.element.classList.add('candy-clear');
                    setTimeout(() => {
                        tile.element.classList.remove('candy-clear');
                        resolve();
                    }, ANIMATION_DURATION);
                } else {
                    resolve();
                }
            });
        });
        await Promise.all(promises);
    }
    
    static async animateFall(board) {
        let promises = [];
        
        for (let c = 0; c < columns; c++) {
            let writeRow = rows - 1;
            
            for (let r = rows - 1; r >= 0; r--) {
                if (!board[r][c].isBlank()) {
                    if (r !== writeRow && !board[writeRow][c].element.classList.contains('candy-fall')) {
                        let tile = board[r][c];
                        let distance = (writeRow - r) * 50; // 50px per row
                        
                        promises.push(new Promise(resolve => {
                            tile.element.classList.add('candy-fall');
                            tile.element.style.transform = `translateY(${distance}px)`;
                            
                            setTimeout(() => {
                                tile.element.style.transform = 'translateY(0)';
                                setTimeout(() => {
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
    
    static async animateFallWithDistances(fallDistances) {
        let promises = fallDistances.map(({tile, distance}) => {
            return new Promise(resolve => {
                if (tile.element) {
                    tile.element.classList.add('candy-fall');
                    tile.element.style.transform = `translateY(${distance}px)`;
                    
                    setTimeout(() => {
                        tile.element.style.transform = 'translateY(0)';
                        setTimeout(() => {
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
    
    static async animateCreate(tiles) {
        let promises = tiles.map(tile => {
            return new Promise(resolve => {
                if (tile.element) {
                    tile.element.classList.add('candy-create');
                    setTimeout(() => {
                        tile.element.classList.remove('candy-create');
                        resolve();
                    }, ANIMATION_DURATION);
                } else {
                    resolve();
                }
            });
        });
        await Promise.all(promises);
    }
    
    static async animateSwap(tile1, tile2) {
        return new Promise(resolve => {
            tile1.element.classList.add('candy-swap');
            tile2.element.classList.add('candy-swap');
            
            setTimeout(() => {
                tile1.element.classList.remove('candy-swap');
                tile2.element.classList.remove('candy-swap');
                resolve();
            }, 200);
        });
    }
}

// ==================== INITIALIZATION ====================
window.onload = function () {
    startLevel('easy');
};

function startLevel(difficulty) {
    if (timerInterval) clearInterval(timerInterval);
    
    currentDifficulty = difficulty;
    board = [];
    score = 0;
    gameActive = true;
    gameState = "idle";
    cascadeCounter = 0;
    animationQueue = [];
    isAnimating = false;
    
    var boardElement = document.getElementById("board");
    if (boardElement) boardElement.innerHTML = "";
    
    movesLeft = difficultyConfig[currentDifficulty].moves;
    timeLeft = difficultyConfig[currentDifficulty].time;
    
    updateUI();
    startTimer();
    createBoard();
}

// ==================== UI FUNCTIONS ====================
function updateUI() {
    var movesElem = document.getElementById("moves");
    var timeElem = document.getElementById("time");
    var levelElem = document.getElementById("level");
    var scoreElem = document.getElementById("score");
    var targetElem = document.getElementById("target");
    
    if (movesElem) movesElem.innerText = movesLeft;
    if (timeElem) timeElem.innerText = timeLeft;
    if (levelElem) levelElem.innerText = difficultyConfig[currentDifficulty].name;
    if (scoreElem) scoreElem.innerText = score;
    if (targetElem) targetElem.innerText = difficultyConfig[currentDifficulty].targetScore;
}

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gameActive) return;
        timeLeft--;
        updateUI();
        if (timeLeft <= 0) {
            endGame("⏱ Time Up!");
        }
    }, 1000);
}

// ==================== BOARD CREATION ====================
function createBoard() {
    for (let r = 0; r < rows; r++) {
        let row = [];
        for (let c = 0; c < columns; c++) {
            let tile = new Tile(r, c, randomCandy());
            let element = createTileElement(tile);
            document.getElementById("board").append(element);
            tile.element = element;
            row.push(tile);
        }
        board.push(row);
    }
    
    setTimeout(() => {
        clearInitialMatches();
    }, 100);
}

function createTileElement(tile) {
    let element = document.createElement("img");
    element.id = tile.getId();
    element.draggable = true;
    element.src = getImage(tile.color, tile.type);
    
    element.addEventListener("dragstart", (e) => {
        if (!gameActive || gameState !== "idle") {
            e.preventDefault();
            return false;
        }
        currTile = tile;
    });
    
    element.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
    });
    
    element.addEventListener("drop", (e) => {
        e.preventDefault();
        otherTile = tile;
    });
    
    element.addEventListener("dragend", () => {
        if (!gameActive || gameState !== "idle" || !currTile || !otherTile) return;
        handleSwap(currTile, otherTile);
    });
    
    return element;
}

function updateTileElement(tile) {
    if (tile.element) {
        if (!tile.isBlank()) {
            tile.element.src = getImage(tile.color, tile.type);
        } else {
            tile.element.src = "./images/blank.png";
        }
    }
}

function getImage(color, type) {
    if (color === "blank") return "./images/blank.png";
    if (type === "choco") return "./images/Choco.png";
    if (type === "striped-h") return `./images/${color}-Striped-Horizontal.png`;
    if (type === "striped-v") return `./images/${color}-Striped-Vertical.png`;
    if (type === "wrapped") return `./images/${color}-Wrapped.png`;
    return `./images/${color}.png`;
}

function randomCandy() {
    return candies[Math.floor(Math.random() * candies.length)];
}

// ==================== MATCH DETECTION ====================
function clearInitialMatches() {
    let matches = findAllMatches();
    
    if (matches.length > 0) {
        matches.forEach(match => {
            match.forEach(tile => {
                tile.color = "blank";
                tile.type = "normal";
                updateTileElement(tile);
            });
        });
        
        setTimeout(() => {
            applyGravity();
            refillBoard();
            clearInitialMatches();
        }, 150);
    }
}

function findAllMatches() {
    let allMatches = [];
    
    // Horizontal matches - collect ALL matches even if they overlap
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns - 2; c++) {
            let tile = board[r][c];
            if (tile.isBlank()) continue;
            
            let match = [tile];
            let nextC = c + 1;
            
            while (nextC < columns && !board[r][nextC].isBlank() && 
                   board[r][nextC].color === tile.color) {
                match.push(board[r][nextC]);
                nextC++;
            }
            
            if (match.length >= 3) {
                match.orientation = "horizontal";
                // Sort match spatially (by column for horizontal matches)
                match.sort((a, b) => a.col - b.col);
                allMatches.push(match);
                c = nextC - 1;
            }
        }
    }
    
    // Vertical matches - collect ALL matches even if they overlap
    for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows - 2; r++) {
            let tile = board[r][c];
            if (tile.isBlank()) continue;
            
            let match = [tile];
            let nextR = r + 1;
            
            while (nextR < rows && !board[nextR][c].isBlank() && 
                   board[nextR][c].color === tile.color) {
                match.push(board[nextR][c]);
                nextR++;
            }
            
            if (match.length >= 3) {
                match.orientation = "vertical";
                // Sort match spatially (by row for vertical matches)
                match.sort((a, b) => a.row - b.row);
                allMatches.push(match);
                r = nextR - 1;
            }
        }
    }
    
    // L/T shapes - detect intersections between horizontal and vertical matches
    let ltShapes = findIntersectionShapes(allMatches);
    
    // If L/T shapes found, we need to handle them specially
    if (ltShapes.length > 0) {
        // Create a new match list that prioritizes L/T shapes
        let finalMatches = [...ltShapes];
        
        // Track which tiles are covered by L/T shapes
        let ltTiles = new Set();
        ltShapes.forEach(shape => {
            shape.forEach(tile => ltTiles.add(tile.getId()));
        });
        
        // Add regular matches that don't overlap with L/T shapes
        allMatches.forEach(match => {
            let overlapsWithLT = match.some(tile => ltTiles.has(tile.getId()));
            if (!overlapsWithLT) {
                finalMatches.push(match);
            }
        });
        
        return finalMatches;
    }
    
    return allMatches;
}

function findIntersectionShapes(matches) {
    let horizontalMatches = matches.filter(m => m.orientation === "horizontal");
    let verticalMatches = matches.filter(m => m.orientation === "vertical");
    let intersectionShapes = [];
    let processedIntersections = new Set();
    
    horizontalMatches.forEach(hMatch => {
        verticalMatches.forEach(vMatch => {
            // Find ALL common tiles between this horizontal and vertical match
            let commonTiles = [];
            
            for (let hTile of hMatch) {
                for (let vTile of vMatch) {
                    if (hTile.getId() === vTile.getId()) {
                        commonTiles.push(hTile);
                        break;
                    }
                }
            }
            
            // If there's at least one common tile, this forms an L/T shape
            if (commonTiles.length > 0) {
                // Use the first common tile as the intersection point
                let commonTile = commonTiles[0];
                
                // Skip if we've already processed an intersection at this tile
                if (processedIntersections.has(commonTile.getId())) {
                    return;
                }
                
                processedIntersections.add(commonTile.getId());
                
                let combinedShape = [];
                let seen = new Set();
                
                // Add all tiles from horizontal match
                hMatch.forEach(tile => {
                    if (!seen.has(tile.getId())) {
                        combinedShape.push(tile);
                        seen.add(tile.getId());
                    }
                });
                
                // Add all tiles from vertical match (excluding duplicates)
                vMatch.forEach(tile => {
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

function analyzeMatch(match) {
    if (match.isLorT) {
        return { type: "L/T", length: match.length };
    }
    
    if (match.length >= 5) {
        return { type: "5-row", orientation: match.orientation };
    } else if (match.length === 4) {
        return { type: "4-row", orientation: match.orientation };
    } else if (match.length === 3) {
        return { type: "3-row", orientation: match.orientation };
    }
    
    return { type: "unknown", length: match.length };
}

// ==================== SWAP & MATCH PROCESSING ====================
async function handleSwap(tile1, tile2) {
    let [r1, c1] = [tile1.row, tile1.col];
    let [r2, c2] = [tile2.row, tile2.col];
    
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) {
        resetDrag();
        return;
    }
    
    gameState = "swapping";
    
    // Animate swap
    await AnimationController.animateSwap(tile1, tile2);
    
    // Perform swap
    swapTiles(tile1, tile2);
    
    let hasMatch = checkBoardForMatches();
    
    if (!hasMatch) {
        swapTiles(tile1, tile2);
        gameState = "idle";
        resetDrag();
        return;
    }
    
    movesLeft--;
    updateUI();
    
    if (movesLeft <= 0) {
        gameState = "checking";
        setTimeout(() => {
            if (!checkWinCondition()) {
                endGame("❌ No Moves Left!");
            }
        }, 300);
    }
    
    let specialsInvolved = [];
    if (tile1.type !== "normal") specialsInvolved.push(tile1);
    if (tile2.type !== "normal") specialsInvolved.push(tile2);
    
    if (specialsInvolved.length > 0) {
        gameState = "activating";
        activateSpecialCombination(specialsInvolved, tile1, tile2);
    }
    
    resetDrag();
    
    setTimeout(() => {
        processCascade();
    }, 200);
}

function swapTiles(tile1, tile2) {
    let tempColor = tile1.color;
    let tempType = tile1.type;
    
    tile1.color = tile2.color;
    tile1.type = tile2.type;
    
    tile2.color = tempColor;
    tile2.type = tempType;
    
    updateTileElement(tile1);
    updateTileElement(tile2);
}

function resetDrag() {
    currTile = null;
    otherTile = null;
}

// ==================== SPECIAL CANDY SYSTEM ====================
function activateSpecialCombination(specials, tile1, tile2) {
    if (specials.length === 2) {
        activateSpecialCombo(specials[0], specials[1]);
        specials.forEach(t => {
            t.color = "blank";
            t.type = "normal";
            // Don't update element immediately - let cascade animation handle it
        });
    } else if (specials.length === 1) {
        let special = specials[0];
        let otherTile = (special === tile1) ? tile2 : tile1;
        
        if (special.type === "choco") {
            let targetColor = otherTile.color;
            activateSpecial(special, targetColor);
        } else {
            activateSpecial(special);
        }
        
        special.color = "blank";
        special.type = "normal";
        // Don't update element immediately - let cascade animation handle it
    }
}

function activateSpecialCombo(special1, special2) {
    let type1 = special1.type;
    let type2 = special2.type;
    
    if (type1 === "choco" && type2 === "choco") {
        clearAllCandies();
        score += 500;
        return;
    }
    
    if (type1 === "choco" && (type2 === "striped-h" || type2 === "striped-v")) {
        let bomb = special1;
        let striped = special2;
        let targetColor = bomb.color;
        removeAllColor(targetColor, "striped-" + (striped.type === "striped-h" ? "v" : "h"));
        score += 300;
        return;
    }
    
    if (type2 === "choco" && (type1 === "striped-h" || type1 === "striped-v")) {
        let bomb = special2;
        let striped = special1;
        let targetColor = bomb.color;
        removeAllColor(targetColor, "striped-" + (striped.type === "striped-h" ? "v" : "h"));
        score += 300;
        return;
    }
    
    if (type1 === "choco" && type2 === "wrapped") {
        let bomb = special1;
        let targetColor = bomb.color;
        removeAllColor(targetColor, "wrapped");
        score += 300;
        return;
    }
    
    if (type2 === "choco" && type1 === "wrapped") {
        let bomb = special2;
        let targetColor = bomb.color;
        removeAllColor(targetColor, "wrapped");
        score += 300;
        return;
    }
    
    if ((type1 === "striped-h" || type1 === "striped-v") && type2 === "wrapped") {
        clearStripedWrappedCombo(special1, special2);
        score += 250;
        return;
    }
    
    if ((type2 === "striped-h" || type2 === "striped-v") && type1 === "wrapped") {
        clearStripedWrappedCombo(special2, special1);
        score += 250;
        return;
    }
    
    if ((type1 === "striped-h" || type1 === "striped-v") && 
        (type2 === "striped-h" || type2 === "striped-v")) {
        activateSpecial(special1);
        activateSpecial(special2);
        score += 200;
        return;
    }
    
    if (type1 === "wrapped" && type2 === "wrapped") {
        activateSpecial(special1);
        activateSpecial(special2);
        score += 200;
        return;
    }
    
    activateSpecial(special1);
    activateSpecial(special2);
    score += 100;
}

function clearAllCandies() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            if (!board[r][c].isBlank()) {
                board[r][c].color = "blank";
                board[r][c].type = "normal";
                // Don't update element immediately - let cascade animation handle it
            }
        }
    }
}

function clearStripedWrappedCombo(striped, wrapped) {
    activateSpecial(striped);
    activateSpecial(wrapped);
}

function activateSpecial(tile, targetColor = null) {
    if (tile.isBlank()) return;
    
    switch(tile.type) {
        case "striped-h": 
            clearEntireRow(tile); 
            score += 10 * (columns - 2);
            break;
        case "striped-v": 
            clearEntireColumn(tile); 
            score += 10 * (rows - 2);
            break;
        case "wrapped": 
            explode3x3(tile); 
            score += 10 * 8;
            break;
        case "choco": 
            let colorToRemove = targetColor || tile.color;
            // Safety check: ensure we have a valid color
            if (colorToRemove && colorToRemove !== "blank") {
                removeAllColor(colorToRemove);
            }
            break;
    }
}

function clearEntireRow(tile) {
    for (let c = 0; c < columns; c++) {
        let t = board[tile.row][c];
        if (!t.isBlank()) {
            t.color = "blank";
            t.type = "normal";
            // Don't update element immediately - let cascade animation handle it
        }
    }
}

function clearEntireColumn(tile) {
    for (let r = 0; r < rows; r++) {
        let t = board[r][tile.col];
        if (!t.isBlank()) {
            t.color = "blank";
            t.type = "normal";
            // Don't update element immediately - let cascade animation handle it
        }
    }
}

function explode3x3(tile) {
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            let nr = tile.row + i;
            let nc = tile.col + j;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < columns) {
                let t = board[nr][nc];
                if (!t.isBlank()) {
                    t.color = "blank";
                    t.type = "normal";
                    // Don't update element immediately - let cascade animation handle it
                }
            }
        }
    }
}

function removeAllColor(color, convertTo = null) {
    // Safety check: don't process invalid colors
    if (!color || color === "blank") {
        return;
    }
    
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            let tile = board[r][c];
            if (tile.color === color && !tile.isBlank()) {
                if (convertTo && tile.type === "normal") {
                    tile.type = convertTo;
                } else {
                    tile.color = "blank";
                    tile.type = "normal";
                }
                // Don't update element immediately - let cascade animation handle it
                score += 20;
            }
        }
    }
}

// ==================== CASCADE PROCESSING ====================
async function processCascade() {
    if (!gameActive) return;
    
    cascadeCounter++;
    if (cascadeCounter > MAX_CASCADES) {
        gameState = "idle";
        cascadeCounter = 0;
        return;
    }
    
    gameState = "checking";
    
    let allMatches = findAllMatches();
    
    if (allMatches.length === 0) {
        // Check if there are blank tiles that need to be processed
        let hasBlankTiles = false;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < columns; c++) {
                if (board[r][c].isBlank()) {
                    hasBlankTiles = true;
                    break;
                }
            }
            if (hasBlankTiles) break;
        }
        
        if (hasBlankTiles) {
            // Process blank tiles even without matches (from special candy activation)
            gameState = "falling";
            
            // Apply gravity
            applyGravity();
            
            // Update visuals after gravity
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < columns; c++) {
                    updateTileElement(board[r][c]);
                }
            }
            
            // Refill board
            refillBoard();
            
            // Update visuals for new tiles
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < columns; c++) {
                    updateTileElement(board[r][c]);
                }
            }
            
            // Continue cascade to check for new matches
            setTimeout(() => {
                processCascade();
            }, ANIMATION_DURATION);
        } else {
            // No matches and no blank tiles - cascade is complete
            gameState = "idle";
            cascadeCounter = 0;
            setTimeout(() => {
                if (gameState === "idle" && gameActive) {
                    checkGameOver();
                }
            }, 100);
        }
        return;
    }
    
    gameState = "activating";
    
    // CORRECT FLOW:
    // 1. Create special candies FIRST (update data)
    // 2. Mark remaining tiles for clearing
    // 3. Animate clearing
    // 4. Clear tiles (update data)
    // 5. Activate existing specials in matches
    // 6. Apply gravity (update data)
    // 7. Animate falling
    // 8. Refill (update data)
    
    let tilesToClear = new Set();
    let createdSpecials = [];
    let processedTiles = new Set(); // Prevent duplicate processing
    let existingSpecialsInMatches = []; // Track existing specials to activate
    
    // STEP 1: Create special candies and mark tiles to clear
    allMatches.forEach(match => {
        // Skip if this match was already processed
        let alreadyProcessed = match.some(tile => processedTiles.has(tile.getId()));
        if (alreadyProcessed && match.length <= 3) {
            return; // Skip duplicate small matches
        }
        
        let info = analyzeMatch(match);
        let specialTile = null;
        
        // FIRST: Check if match contains existing special candy
        let existingSpecial = null;
        match.forEach(tile => {
            if (tile.isSpecial() && !existingSpecial) {
                existingSpecial = tile;
            }
        });
        
        // If match has existing special, activate it
        if (existingSpecial) {
            existingSpecialsInMatches.push(existingSpecial);
        }
        
        // Create special candy based on match type (only if no existing special)
        if (!existingSpecial) {
            if (info.type === "5-row") {
                specialTile = findCenterTile(match);
                // Protect: don't overwrite if already special
                if (specialTile.type === "normal") {
                    specialTile.type = "choco";
                }
                score += 100;
            } 
            else if (info.type === "L/T") {
                specialTile = match.intersectionTile;
                if (!specialTile) {
                    specialTile = findCenterTile(match);
                }
                // Protect: don't overwrite if already special
                if (specialTile.type === "normal") {
                    specialTile.type = "wrapped";
                }
                score += 60;
            } 
            else if (info.type === "4-row") {
                specialTile = findCenterTile(match);
                // Protect: don't overwrite if already special
                // Horizontal match → horizontal striped candy
                // Vertical match → vertical striped candy
                if (specialTile.type === "normal") {
                    specialTile.type = (info.orientation === "horizontal") ? "striped-h" : "striped-v";
                }
                score += 60;
            } 
            else {
                score += 30;
            }
        } else {
            // Match contains existing special - just add score
            score += 30;
        }
        
        // Mark all tiles EXCEPT the special tile for clearing
        match.forEach(tile => {
            if (tile !== specialTile && 
                tile !== existingSpecial && 
                !createdSpecials.includes(tile) &&
                !existingSpecialsInMatches.includes(tile)) {
                tilesToClear.add(tile);
            }
            processedTiles.add(tile.getId()); // Mark as processed
        });
        
        // Track created special
        if (specialTile && !createdSpecials.includes(specialTile)) {
            createdSpecials.push(specialTile);
        }
    });
    
    // STEP 2: Activate existing specials FIRST (they clear additional tiles)
    if (existingSpecialsInMatches.length > 0) {
        existingSpecialsInMatches.forEach(tile => {
            // Activate the special - this will clear tiles
            activateSpecial(tile);
            // Mark the special tile itself for clearing after activation
            tilesToClear.add(tile);
        });
    }
    
    // Collect ALL blank tiles (including those cleared by special activation)
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            if (board[r][c].isBlank() && !tilesToClear.has(board[r][c])) {
                tilesToClear.add(board[r][c]);
            }
        }
    }
    
    // STEP 3: Animate clearing
    let tilesArray = Array.from(tilesToClear);
    if (tilesArray.length > 0) {
        await AnimationController.animateClear(tilesArray);
    }
    
    // STEP 4: NOW clear tiles (update data AFTER animation)
    tilesToClear.forEach(tile => {
        tile.color = "blank";
        tile.type = "normal";
    });
    
    // STEP 5: Update all visuals after data changes
    createdSpecials.forEach(tile => {
        updateTileElement(tile);
    });
    tilesToClear.forEach(tile => {
        updateTileElement(tile);
    });
    
    updateUI();
    
    // STEP 6: Calculate fall distances BEFORE applying gravity
    let fallDistances = [];
    for (let c = 0; c < columns; c++) {
        let writeRow = rows - 1;
        
        for (let r = rows - 1; r >= 0; r--) {
            if (!board[r][c].isBlank()) {
                if (r !== writeRow) {
                    // Record the fall distance for this tile
                    let distance = (writeRow - r) * 50; // 50px per row
                    fallDistances.push({
                        tile: board[r][c],
                        distance: distance,
                        targetRow: writeRow
                    });
                }
                writeRow--;
            }
        }
    }
    
    // STEP 7: Apply gravity (update data)
    applyGravity();
    
    // STEP 8: Animate the falling using pre-calculated distances
    if (fallDistances.length > 0) {
        await AnimationController.animateFallWithDistances(fallDistances);
    }
    
    // STEP 9: Update visuals after gravity
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            updateTileElement(board[r][c]);
        }
    }
    
    // STEP 9: Refill board (update data)
    refillBoard();
    
    // STEP 10: Update visuals for new tiles
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            updateTileElement(board[r][c]);
        }
    }
    
    // Continue cascade with proper timing
    setTimeout(() => {
        processCascade();
    }, ANIMATION_DURATION);
}

function findCenterTile(match) {
    // Sort spatially to find true center
    match.sort((a, b) => a.row - b.row || a.col - b.col);
    return match[Math.floor(match.length / 2)];
}

// ==================== GRAVITY & REFILL ====================
function applyGravity() {
    for (let c = 0; c < columns; c++) {
        let writeRow = rows - 1;
        
        for (let r = rows - 1; r >= 0; r--) {
            if (!board[r][c].isBlank()) {
                if (r !== writeRow) {
                    board[writeRow][c].color = board[r][c].color;
                    board[writeRow][c].type = board[r][c].type;
                    updateTileElement(board[writeRow][c]);
                    
                    board[r][c].color = "blank";
                    board[r][c].type = "normal";
                    updateTileElement(board[r][c]);
                }
                writeRow--;
            }
        }
    }
}

function refillBoard() {
    let newTiles = [];
    for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows; r++) {
            if (board[r][c].isBlank()) {
                board[r][c].color = randomCandy();
                board[r][c].type = "normal";
                updateTileElement(board[r][c]);
                newTiles.push(board[r][c]);
            }
        }
    }
    return newTiles;
}

// ==================== VALIDATION ====================
function checkBoardForMatches() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns - 2; c++) {
            if (!board[r][c].isBlank() &&
                board[r][c].color === board[r][c+1].color &&
                board[r][c].color === board[r][c+2].color) {
                return true;
            }
        }
    }
    for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows - 2; r++) {
            if (!board[r][c].isBlank() &&
                board[r][c].color === board[r+1][c].color &&
                board[r][c].color === board[r+2][c].color) {
                return true;
            }
        }
    }
    return false;
}

function hasValidMoves() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            if (c + 1 < columns && wouldCreateMatch(board[r][c], board[r][c+1])) return true;
            if (r + 1 < rows && wouldCreateMatch(board[r][c], board[r+1][c])) return true;
        }
    }
    return false;
}

function wouldCreateMatch(tile1, tile2) {
    if (tile1.isBlank() || tile2.isBlank()) return false;
    
    let tempColor1 = tile1.color, tempType1 = tile1.type;
    let tempColor2 = tile2.color, tempType2 = tile2.type;
    
    tile1.color = tempColor2; tile1.type = tempType2;
    tile2.color = tempColor1; tile2.type = tempType1;
    
    let hasMatch = checkBoardForMatches();
    
    tile1.color = tempColor1; tile1.type = tempType1;
    tile2.color = tempColor2; tile2.type = tempType2;
    
    return hasMatch;
}

function shuffleBoard() {
    gameState = "falling";
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            board[r][c].color = randomCandy();
            board[r][c].type = "normal";
            updateTileElement(board[r][c]);
        }
    }
    setTimeout(() => processCascade(), 100);
}

// ==================== GAME OVER ====================
function checkWinCondition() {
    let targetScore = difficultyConfig[currentDifficulty].targetScore;
    
    if (score >= targetScore) {
        gameActive = false;
        gameState = "gameover";
        clearInterval(timerInterval);
        
        let message = `🎉 Congratulations!\n`;
        message += `${difficultyConfig[currentDifficulty].name} Mode Complete!\n`;
        message += `Final Score: ${score}\n`;
        message += `Target: ${targetScore}\n`;
        
        setTimeout(() => {
            alert(message + "\n\nTry a harder difficulty!");
            startLevel(currentDifficulty);
        }, 300);
        
        return true;
    }
    return false;
}

function checkGameOver() {
    if (hasValidMoves()) return;
    if (checkWinCondition()) return;
    
    if (movesLeft > 0 && timeLeft > 0) shuffleBoard();
    else endGame("😢 No More Moves!");
}

function endGame(msg) {
    if (!gameActive) return;
    gameActive = false;
    gameState = "gameover";
    clearInterval(timerInterval);
    
    let targetScore = difficultyConfig[currentDifficulty].targetScore;
    let message = `${msg}\n`;
    message += `Final Score: ${score}\n`;
    message += `Target Score: ${targetScore}\n`;
    
    if (score >= targetScore) {
        message += `\n✅ You reached the target!`;
    } else {
        message += `\n❌ You didn't reach the target.`;
    }
    
    message += `\n\nTry again?`;
    
    setTimeout(() => {
        if (confirm(message)) {
            startLevel(currentDifficulty);
        }
    }, 300);
}
