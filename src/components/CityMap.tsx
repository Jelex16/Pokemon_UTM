import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import './CityMap.css';

import grassTileset from '../assets/resources/grass.png';
import rocksTileset from '../assets/resources/rocks.png';
import pathTileset from '../assets/resources/path.png';

interface CityMapProps {
  playerName: string;
  hasPokedex?: boolean;
  onOpenPokedex?: (currentPos: { x: number, y: number }) => void;
  initialPosition?: { x: number, y: number };
}

const TILE_SIZE = 32;
const MAP_WIDTH = 80;
const MAP_HEIGHT = 80;

type TileType = 'grass' | 'tall-grass' | 'dark-grass' | 'path' | 'parking' | 'building-main' | 'building-lab' | 'building-gym-grass' | 'building-gym-water' | 'building-gym-fire' | 'building-poke-center' | 'water' | 'field' | 'track-border' | 'tree' | 'rock' | 'gym-entrance' | 'obstacle';

export default function CityMap({ playerName, hasPokedex = false, onOpenPokedex, initialPosition }: CityMapProps) {
  const [playerPos, setPlayerPos] = useState(initialPosition || {
    x: 40 * TILE_SIZE + TILE_SIZE / 2,
    y: 75 * TILE_SIZE + TILE_SIZE / 2
  });

  const playerPosRef = useRef(playerPos);

  useEffect(() => {
    if (initialPosition) {
      playerPosRef.current = initialPosition;
      setPlayerPos(initialPosition);
    }
  }, []);

  const keysPressed = useRef<Set<string>>(new Set());
  const requestRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const PLAYER_SPEED = 4.0;

  const grassImg = useRef<HTMLImageElement>(new Image());
  const rocksImg = useRef<HTMLImageElement>(new Image());
  const pathImg = useRef<HTMLImageElement>(new Image());
  const [imagesLoaded, setImagesLoaded] = useState(false);

  useEffect(() => {
    let loadedCount = 0;
    const totalImages = 3;
    const checkLoaded = () => {
      loadedCount++;
      if (loadedCount === totalImages) setImagesLoaded(true);
    };
    grassImg.current.src = grassTileset;
    grassImg.current.onload = checkLoaded;
    rocksImg.current.src = rocksTileset;
    rocksImg.current.onload = checkLoaded;
    pathImg.current.src = pathTileset;
    pathImg.current.onload = checkLoaded;
  }, []);

  const [viewportSize, setViewportSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  useEffect(() => {
    const handleResize = () => setViewportSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const { collisionMap, visualMap, variantMap } = useMemo(() => {
    const colMap: boolean[][] = [];
    const visMap: TileType[][] = [];
    const varMap: number[][] = [];

    // Initialize with default grass
    for (let y = 0; y < MAP_HEIGHT; y++) {
      colMap[y] = [];
      visMap[y] = [];
      varMap[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        colMap[y][x] = true; // Default walkable
        visMap[y][x] = 'grass';
        // Standard grass variants: 0 or 1 (Row 0 Col 0/1)
        varMap[y][x] = Math.random() > 0.5 ? 0 : 1;
      }
    }

    const paintArea = (x1: number, y1: number, x2: number, y2: number, type: TileType, walkable: boolean, variant?: number) => {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (y >= 0 && y < MAP_HEIGHT && x >= 0 && x < MAP_WIDTH) {
            visMap[y][x] = type;
            colMap[y][x] = walkable;
            if (variant !== undefined) varMap[y][x] = variant;
          }
        }
      }
    };

    // --- MAP ZONES (Terrain First) ---

    // 1. Background: Default is Grass (done in init loop)

    // 2. Zona de Agua (Noreste / Top-Right) #7DBCE5
    paintArea(55, 0, 79, 25, 'water', false);
    // Island
    paintArea(68, 5, 75, 12, 'grass', true);

    // 3. Zona de Roca (Sureste / Bottom-Right) #C4A07B
    // Using 'rock' type for the ground color.
    paintArea(62, 50, 79, 79, 'rock', true, 0);

    // 4. Hierba Oscura (Suroeste / Bottom-Left) #486D3A
    paintArea(0, 55, 30, 79, 'dark-grass', true, 4);

    // 5. Hierba Alta (Top-Left & Center Patches) #598A49
    // Top Left large area
    paintArea(0, 0, 40, 20, 'tall-grass', true, 3);
    // Center patches
    paintArea(32, 35, 38, 41, 'tall-grass', true, 3); // Left loop inner
    paintArea(44, 43, 49, 48, 'tall-grass', true, 3); // Right loop inner
    paintArea(52, 60, 62, 65, 'tall-grass', true, 3); // Bottom patch near rock

    // 6. Paths (The Grey Network) #D2D2D0
    // Main Diagonal-ish Road (Top-Left to Center)
    paintArea(0, 22, 10, 28, 'path', true);
    paintArea(8, 26, 20, 32, 'path', true);
    paintArea(18, 30, 30, 36, 'path', true);

    // Central Hub / Loops
    paintArea(28, 34, 52, 58, 'path', true);
    // Cutouts for loops (restore grass/tall-grass is simpler if we just paint path around, but here we paint path block then cutout)
    paintArea(33, 36, 37, 40, 'tall-grass', true, 3);
    paintArea(45, 44, 48, 47, 'tall-grass', true, 3);

    // Bottom Paved Area (Large)
    paintArea(20, 58, 55, 75, 'path', true);
    paintArea(20, 58, 25, 65, 'path', true); // Connection left

    // Connection to Water
    paintArea(52, 36, 56, 40, 'path', true);
    paintArea(55, 25, 60, 40, 'path', true); // Vertical up

    // Connection to Rock
    paintArea(55, 65, 62, 70, 'path', true);

    // 7. Impassable Grass (Obstacles) #6C9456
    // Near city boundaries and special areas
    paintArea(12, 18, 28, 20, 'obstacle', false, 2); // Diagonal border top
    paintArea(58, 20, 62, 25, 'obstacle', false, 2); // Near water
    paintArea(52, 15, 54, 25, 'obstacle', false, 2);

    // --- BUILDINGS REMOVED (Only Terrain & Paths) ---
    // (Previous code removed buildings, these comments are just placeholders now if any logic remained)

    // Boundaries (Obstacles)
    paintArea(0, 0, MAP_WIDTH - 1, 1, 'obstacle', false, 2);
    paintArea(0, MAP_HEIGHT - 2, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'obstacle', false, 5);
    paintArea(0, 0, 1, MAP_HEIGHT - 1, 'obstacle', false, 2);
    paintArea(MAP_WIDTH - 2, 0, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'obstacle', false, 5);


    // Calculate path variants (9-slice)
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (visMap[y][x] === 'path') {
          const isPath = (dx: number, dy: number) => {
            const newX = x + dx;
            const newY = y + dy;
            if (newX < 0 || newX >= MAP_WIDTH || newY < 0 || newY >= MAP_HEIGHT) return false;
            // Treat bounds as path to avoid borders on edge
            return visMap[newY][newX] === 'path';
          };

          const n = isPath(0, -1);
          const s = isPath(0, 1);
          const w = isPath(-1, 0);
          const e = isPath(1, 0);

          let variant = 10; // Default Center (Local 5 -> Global 10)

          if (!n && !w) variant = 3;       // Top-Left (Local 1 -> Global 3)
          else if (!n && !e) variant = 5;  // Top-Right (Local 3 -> Global 5)
          else if (!s && !w) variant = 15; // Bottom-Left (Local 7 -> Global 15)
          else if (!s && !e) variant = 17; // Bottom-Right (Local 9 -> Global 17)
          else if (!n) variant = 4;        // Top Edge (Local 2 -> Global 4)
          else if (!s) variant = 16;       // Bottom Edge (Local 8 -> Global 16)
          else if (!w) variant = 9;        // Left Edge (Local 4 -> Global 9)
          else if (!e) variant = 11;       // Right Edge (Local 6 -> Global 11)
          else variant = 10;               // Center

          varMap[y][x] = variant;
        }
      }
    }

    return { collisionMap: colMap, visualMap: visMap, variantMap: varMap };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    // Colors matching user hex codes
    const colors: Record<TileType, string> = {
      'grass': '#9DD858',      // Pasto caminable
      'tall-grass': '#558D47', // Hierba normal (matches "Hierba Alta" visual placement usually)
      'dark-grass': '#602A82', // Hierba oscura (Purple)
      'path': '#D2D2D0',       // Maintained Grey
      'rock': '#8B4513',       // Zona de roca (Cafe/Brown)
      'water': '#7DBCE5',      // Maintained Water
      'obstacle': '#689054',   // Hierba no traspasable
      'parking': '#333333',
      'building-main': '#bf5b4b',
      'building-lab': '#6a7c8f',
      'building-gym-grass': '#4caf50',
      'building-gym-water': '#2196f3',
      'building-gym-fire': '#f44336',
      'building-poke-center': '#e91e63',
      'field': '#6cb055',
      'track-border': '#d46a6a',
      'tree': '#006400',
      'gym-entrance': '#000000'
    };

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const type = visualMap[y][x];
        const variant = variantMap[y][x];
        const destX = x * TILE_SIZE;
        const destY = y * TILE_SIZE;

        if (imagesLoaded) {
          // Helper to get spritesheet coords (2 rows, 3 cols) for grass.png
          // 2 rows, 3 cols.
          // Indices:
          // 0, 1, 2 (Top Row)
          // 3, 4, 5 (Bottom Row)
          const SHEET_WIDTH = 620; // Original image size
          const SHEET_HEIGHT = 430;
          const COLS = 3;
          const ROWS = 2;

          const spriteW = SHEET_WIDTH / COLS;
          const spriteH = SHEET_HEIGHT / ROWS;

          const getGrassSrc = (v: number) => ({
            sx: (v % COLS) * spriteW,
            sy: Math.floor(v / COLS) * spriteH,
            sw: spriteW,
            sh: spriteH
          });

          const getPathSrc = (v: number) => {
            const PATH_COLS = 6;
            return {
              sx: (v % PATH_COLS) * TILE_SIZE,
              sy: Math.floor(v / PATH_COLS) * TILE_SIZE,
              sw: TILE_SIZE,
              sh: TILE_SIZE
            };
          };

          // Draw Ground Base first to avoid gaps
          ctx.fillStyle = '#90EE90'; // Default grass
          ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);

          if (type === 'path') {
            ctx.fillStyle = '#D2B48C';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
            const { sx, sy, sw, sh } = getPathSrc(variant);
            ctx.drawImage(pathImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (['grass', 'tall-grass', 'dark-grass', 'tree', 'obstacle'].includes(type)) {
            // Render based on variant mapping
            const { sx, sy, sw, sh } = getGrassSrc(variant);
            ctx.drawImage(grassImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'rock') {
            // Assuming logic for single rock variant 0
            // Or cave entrance logic
            // Using rocksImg
            const ROCK_COLS = 5;
            const rockSx = (variant % ROCK_COLS) * TILE_SIZE;
            const rockSy = Math.floor(variant / ROCK_COLS) * TILE_SIZE;
            ctx.drawImage(rocksImg.current, rockSx, rockSy, TILE_SIZE, TILE_SIZE, destX, destY, TILE_SIZE, TILE_SIZE);
          } else {
            // Buildings, water, etc
            ctx.fillStyle = colors[type] || '#FFFFFF';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);

            if (type === 'parking') {
              ctx.strokeStyle = 'white';
              ctx.setLineDash([2, 2]);
              ctx.strokeRect(destX, destY, TILE_SIZE, TILE_SIZE);
              ctx.setLineDash([]);
            }
          }
        } else {
          ctx.fillStyle = colors[type] || '#FF00FF';
          ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
        }
      }
    }
  }, [visualMap, variantMap, imagesLoaded]);

  const pixelToTile = (pixel: number): number => Math.floor(pixel / TILE_SIZE);

  const checkCollision = useCallback((x: number, y: number): boolean => {
    const minX = TILE_SIZE;
    const maxX = (MAP_WIDTH - 1) * TILE_SIZE;
    const minY = TILE_SIZE;
    const maxY = (MAP_HEIGHT - 1) * TILE_SIZE;
    const playerRadius = TILE_SIZE / 2 - 4;

    if (x < minX + playerRadius || x > maxX - playerRadius ||
      y < minY + playerRadius || y > maxY - playerRadius) return true;

    const tileX = pixelToTile(x);
    const tileY = pixelToTile(y);
    if (tileX < 0 || tileX >= MAP_WIDTH || tileY < 0 || tileY >= MAP_HEIGHT) return true;

    return !collisionMap[tileY][tileX];
  }, [collisionMap]);

  const movePlayer = useCallback(() => {
    if (keysPressed.current.size === 0) {
      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    const currentPos = playerPosRef.current;
    let newX = currentPos.x;
    let newY = currentPos.y;
    let direction = null;
    const keys = keysPressed.current;

    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) { direction = 'up'; newY -= PLAYER_SPEED; }
    else if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) { direction = 'down'; newY += PLAYER_SPEED; }
    else if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) { direction = 'left'; newX -= PLAYER_SPEED; }
    else if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) { direction = 'right'; newX += PLAYER_SPEED; }

    if (!direction) {
      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    let finalX = currentPos.x;
    let finalY = currentPos.y;

    if (direction === 'up' || direction === 'down') {
      if (!checkCollision(currentPos.x, newY)) finalY = newY;
    } else {
      if (!checkCollision(newX, currentPos.y)) finalX = newX;
    }

    const nextPos = { x: finalX, y: finalY };
    playerPosRef.current = nextPos;
    setPlayerPos(nextPos);
    requestRef.current = requestAnimationFrame(movePlayer);
  }, [checkCollision, PLAYER_SPEED]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(movePlayer);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [movePlayer]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D'];
    if (keys.includes(e.key)) { e.preventDefault(); keysPressed.current.add(e.key); }
  }, []);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    keysPressed.current.delete(e.key);
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  const cameraX = Math.max(0, Math.min(playerPos.x - viewportSize.width / 2, MAP_WIDTH * TILE_SIZE - viewportSize.width));
  const cameraY = Math.max(0, Math.min(playerPos.y - viewportSize.height / 2, MAP_HEIGHT * TILE_SIZE - viewportSize.height));

  return (
    <div className="city-map game-container">
      <div className="city-name">Pueblo Paleta</div>
      {hasPokedex && (
        <div className="toolbar">
          <div
            className="toolbar-item pokedex-tool"
            onClick={() => onOpenPokedex?.(playerPosRef.current)}
          >
            <div className="tool-icon">📱</div>
            <div className="tool-label">Pokédex</div>
          </div>
        </div>
      )}

      <div
        className="game-world"
        style={{
          transform: `translate3d(${-cameraX}px, ${-cameraY}px, 0)`,
          width: `${MAP_WIDTH * TILE_SIZE}px`,
          height: `${MAP_HEIGHT * TILE_SIZE}px`
        }}
      >
        <canvas
          ref={canvasRef}
          width={MAP_WIDTH * TILE_SIZE}
          height={MAP_HEIGHT * TILE_SIZE}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />

        <div
          className="player-sprite"
          style={{
            transform: `translate3d(${playerPos.x - TILE_SIZE / 2}px, ${playerPos.y - TILE_SIZE / 2}px, 0)`,
            top: 0, left: 0, transition: 'none'
          }}
        >
          <div className="player-box"></div>
        </div>
      </div>
    </div>
  );
}
