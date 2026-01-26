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

type TileType = 'grass' | 'tall-grass' | 'path' | 'parking' | 'building-main' | 'building-lab' | 'water' | 'field' | 'track-border' | 'tree' | 'rock';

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

    for (let y = 0; y < MAP_HEIGHT; y++) {
      colMap[y] = [];
      visMap[y] = [];
      varMap[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        colMap[y][x] = false;
        visMap[y][x] = 'grass';
        varMap[y][x] = 0;

        // Random tall grass patches (Walkable)
        if ((x * y + x) % 7 === 0 || (x + y) % 5 === 0) {
          // Not everywhere, just patches
          if (Math.random() > 0.6) {
            visMap[y][x] = 'tall-grass';
            // Tall grass variants: 0, 1, 3, 4 (Left 2 columns of 2x3 grid)
            const variants = [0, 1, 3, 4];
            varMap[y][x] = variants[Math.floor(Math.random() * variants.length)];
          }
        }

        // Random obstacles (Trees from grass sheet, Rocks from rock sheet)
        if ((x * y + x + y) % 17 === 0) {
          visMap[y][x] = 'tree';
          colMap[y][x] = false;
          // Tree variants: 2, 5 (Right column of 2x3 grid)
          const variants = [2, 5];
          varMap[y][x] = variants[Math.floor(Math.random() * variants.length)];
        } else if ((x * y + 3 * x) % 31 === 0) {
          visMap[y][x] = 'rock';
          colMap[y][x] = false;
          // Rock variants: 0-5 (All 6 tiles)
          varMap[y][x] = Math.floor(Math.random() * 6);
        }
      }
    }

    const paintArea = (x1: number, y1: number, x2: number, y2: number, type: TileType, walkable: boolean) => {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (y >= 0 && y < MAP_HEIGHT && x >= 0 && x < MAP_WIDTH) {
            visMap[y][x] = type;
            colMap[y][x] = walkable;
            varMap[y][x] = 0;
          }
        }
      }
    };

    // Paths
    paintArea(38, 10, 42, 78, 'path', true);
    paintArea(10, 40, 70, 44, 'path', true);
    paintArea(25, 20, 26, 40, 'path', true);
    paintArea(55, 20, 56, 40, 'path', true);

    // Parking
    paintArea(2, 30, 14, 69, 'parking', true);

    // Sports
    paintArea(60, 30, 74, 59, 'field', true);
    for (let x = 60; x <= 74; x++) { visMap[30][x] = 'track-border'; visMap[59][x] = 'track-border'; }
    for (let y = 30; y <= 59; y++) { visMap[y][60] = 'track-border'; visMap[y][74] = 'track-border'; }

    // Buildings
    paintArea(20, 15, 30, 25, 'building-lab', false);

    // Water
    paintArea(16, 46, 34, 59, 'water', false);

    // Obstacles borders (Trees)
    paintArea(0, 0, MAP_WIDTH - 1, 1, 'tree', false);
    for (let x = 0; x < MAP_WIDTH; x++) { for (let y = 0; y < 2; y++) varMap[y][x] = [2, 5][Math.floor(Math.random() * 2)]; }

    paintArea(0, MAP_HEIGHT - 2, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'tree', false);
    for (let x = 0; x < MAP_WIDTH; x++) { for (let y = MAP_HEIGHT - 2; y < MAP_HEIGHT; y++) varMap[y][x] = [2, 5][Math.floor(Math.random() * 2)]; }

    paintArea(0, 0, 1, MAP_HEIGHT - 1, 'tree', false);
    for (let x = 0; x < 2; x++) { for (let y = 0; y < MAP_HEIGHT; y++) varMap[y][x] = [2, 5][Math.floor(Math.random() * 2)]; }

    paintArea(MAP_WIDTH - 2, 0, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'tree', false);
    for (let x = MAP_WIDTH - 2; x < MAP_WIDTH; x++) { for (let y = 0; y < MAP_HEIGHT; y++) varMap[y][x] = [2, 5][Math.floor(Math.random() * 2)]; }

    return { collisionMap: colMap, visualMap: visMap, variantMap: varMap };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    // Fallback Colors
    const colors: Record<TileType, string> = {
      'grass': '#90EE90',
      'tall-grass': '#228B22',
      'path': '#D2B48C',
      'parking': '#333333',
      'building-main': '#bf5b4b',
      'building-lab': '#6a7c8f',
      'water': '#4fb9e8',
      'field': '#6cb055',
      'track-border': '#d46a6a',
      'tree': '#006400',
      'rock': '#808080'
    };

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const type = visualMap[y][x];
        const variant = variantMap[y][x];
        const destX = x * TILE_SIZE;
        const destY = y * TILE_SIZE;

        if (imagesLoaded) {
          // Helper to get spritesheet coords (2 rows, 3 cols) for 620x430 input
          const SHEET_WIDTH = 620;
          const SHEET_HEIGHT = 430;
          const COLS = 3;
          const ROWS = 2;

          const spriteW = SHEET_WIDTH / COLS;
          const spriteH = SHEET_HEIGHT / ROWS;

          const getSrc = (v: number) => ({
            sx: (v % COLS) * spriteW,
            sy: Math.floor(v / COLS) * spriteH,
            sw: spriteW,
            sh: spriteH
          });

          if (type === 'grass') {
            // Return to solid green color base
            ctx.fillStyle = '#90EE90';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'tall-grass') {
            // Base
            ctx.fillStyle = '#90EE90';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
            // Sprite
            const { sx, sy, sw, sh } = getSrc(variant);
            ctx.drawImage(grassImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'tree') {
            // Base
            ctx.fillStyle = '#90EE90';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
            // Sprite (Indices 2 or 5)
            const { sx, sy, sw, sh } = getSrc(variant);
            ctx.drawImage(grassImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'rock') {
            // Base
            ctx.fillStyle = '#90EE90';
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
            // Sprite (Indices 0-5)
            const { sx, sy, sw, sh } = getSrc(variant);
            ctx.drawImage(rocksImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'path') {
            ctx.drawImage(pathImg.current, 0, 0, TILE_SIZE, TILE_SIZE, destX, destY, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = colors[type];
            ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
            if (type === 'parking') {
              ctx.strokeStyle = 'white';
              ctx.setLineDash([2, 2]);
              ctx.strokeRect(destX, destY, TILE_SIZE, TILE_SIZE);
              ctx.setLineDash([]);
            }
          }
        } else {
          ctx.fillStyle = colors[type];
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
