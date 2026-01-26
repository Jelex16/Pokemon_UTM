import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import './CityMap.css';

import grassTileset from '../assets/resources/grass.png';
import rocksTileset from '../assets/resources/rocks.png';
import pathTileset from '../assets/resources/path.png';
import pokemonCenterSprite from '../assets/resources/Pokemon_Center.png';
import gymSprite from '../assets/resources/gym.png';
import houseSprite from '../assets/resources/casa.png';

interface CityMapProps {
  playerName: string;
  hasPokedex?: boolean;
  onOpenPokedex?: (currentPos: { x: number, y: number }) => void;
  initialPosition?: { x: number, y: number };
}

const TILE_SIZE = 32;
const MAP_WIDTH = 200;
const MAP_HEIGHT = 200;

type TileType = 'grass' | 'tall-grass' | 'dark-grass' | 'path' | 'parking' | 'building-main' | 'building-lab' | 'building-gym-grass' | 'building-gym-water' | 'building-gym-fire' | 'building-poke-center' | 'water' | 'field' | 'track-border' | 'tree' | 'rock' | 'gym-entrance' | 'obstacle' | 'electric' | 'poke-center' | 'gym' | 'house';

export default function CityMap({ playerName, hasPokedex = false, onOpenPokedex, initialPosition }: CityMapProps) {
  const [playerPos, setPlayerPos] = useState(initialPosition || {
    x: 100 * TILE_SIZE + TILE_SIZE / 2,
    y: 100 * TILE_SIZE + TILE_SIZE / 2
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
  const pokemonCenterImg = useRef<HTMLImageElement>(new Image());
  const gymImg = useRef<HTMLImageElement>(new Image());
  const houseImg = useRef<HTMLImageElement>(new Image());
  const [imagesLoaded, setImagesLoaded] = useState(false);

  useEffect(() => {
    let loadedCount = 0;
    const totalImages = 6;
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
    pokemonCenterImg.current.src = pokemonCenterSprite;
    pokemonCenterImg.current.onload = checkLoaded;
    gymImg.current.src = gymSprite;
    gymImg.current.onload = checkLoaded;
    houseImg.current.src = houseSprite;
    houseImg.current.onload = checkLoaded;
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
        colMap[y][x] = true;
        visMap[y][x] = 'grass';
        varMap[y][x] = 0;
      }
    }

    const paintArea = (x1: number, y1: number, x2: number, y2: number, type: TileType, walkable: boolean, variant?: number) => {
      for (let y = Math.max(0, y1); y <= Math.min(MAP_HEIGHT - 1, y2); y++) {
        for (let x = Math.max(0, x1); x <= Math.min(MAP_WIDTH - 1, x2); x++) {
          visMap[y][x] = type;
          colMap[y][x] = walkable;
          if (variant !== undefined) varMap[y][x] = variant;
        }
      }
    };

    const paintCircle = (cx: number, cy: number, radius: number, type: TileType, walkable: boolean, variant?: number) => {
      const r2 = radius * radius;
      for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
        for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
          if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
            if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
              visMap[y][x] = type;
              colMap[y][x] = walkable;
              if (variant !== undefined) varMap[y][x] = variant;
            }
          }
        }
      }
    };

    // Helper for curved paths
    const paintCurve = (x1: number, y1: number, x2: number, y2: number, width: number) => {
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(x1 + (x2 - x1) * t);
        const y = Math.round(y1 + (y2 - y1) * t);
        paintCircle(x, y, width, 'path', true);
      }
    };

    const cx = 100;
    const cy = 100;

    // === BORDERS ===
    paintArea(0, 0, MAP_WIDTH - 1, 3, 'obstacle', false, 5);
    paintArea(0, MAP_HEIGHT - 4, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'obstacle', false, 5);
    paintArea(0, 0, 3, MAP_HEIGHT - 1, 'obstacle', false, 5);
    paintArea(MAP_WIDTH - 4, 0, MAP_WIDTH - 1, MAP_HEIGHT - 1, 'obstacle', false, 5);

    // === 4 CORNER ZONES ===

    // WATER ZONE (Northeast / Top Right)
    paintCircle(160, 30, 35, 'water', false);
    paintCircle(175, 45, 25, 'water', false);
    paintCircle(185, 25, 20, 'water', false);
    paintCircle(165, 35, 6, 'grass', true); // Island

    // ROCK ZONE (Southeast / Bottom Right)
    paintCircle(165, 165, 35, 'rock', true, 0);
    paintCircle(180, 155, 28, 'rock', true, 0);
    paintCircle(175, 180, 25, 'rock', true, 0);

    // DARK GRASS/FOREST ZONE (Southwest / Bottom Left)
    paintCircle(35, 165, 40, 'dark-grass', true, 4);
    paintCircle(50, 145, 30, 'dark-grass', true, 4);
    paintCircle(25, 180, 25, 'dark-grass', true, 4);
    paintCircle(35, 165, 6, 'obstacle', false, 5);

    // ELECTRIC ZONE (Northwest / Top Left) - New!
    paintCircle(35, 35, 35, 'electric', true, 0);
    paintCircle(50, 25, 25, 'electric', true, 0);
    paintCircle(25, 45, 20, 'electric', true, 0);

    // === CENTRAL CITY AREA ===

    // Coordinates for reference: cx=100, cy=100

    // === MAIN PATH NETWORK ===

    // Central Plaza
    paintCircle(cx, cy, 14, 'path', true);
    paintCircle(cx, cy, 6, 'water', false); // Central Fountain

    // Main Roads (Cross axes)
    // Horizontal (West to East)
    paintArea(cx - 50, cy - 4, cx + 50, cy + 3, 'path', true);
    // Vertical (North to South)
    paintArea(cx - 4, cy - 50, cx + 3, cy + 50, 'path', true);

    // Inner Ring Road / Residential Streets
    // West Avenue
    paintArea(cx - 25, cy - 35, cx - 20, cy + 35, 'path', true);
    // East Avenue
    paintArea(cx + 20, cy - 35, cx + 25, cy + 35, 'path', true);

    // Connecting Cross Streets
    paintArea(cx - 50, cy - 25, cx + 50, cy - 20, 'path', true);
    paintArea(cx - 50, cy + 20, cx + 50, cy + 25, 'path', true);


    // === POKEMON CENTER ===
    // Centered North of Plaza
    // Sprite size approx 9x8 tiles
    paintArea(cx - 5, cy - 14, cx + 4, cy - 7, 'poke-center', false);
    // Entrance
    paintArea(cx - 1, cy - 7, cx, cy - 5, 'path', true);


    // === GYMS ===

    // Gym 1 (Water) - North East Corner of City
    // Near Water Zone (Top Right)
    paintArea(cx + 30, cy - 35, cx + 40, cy - 27, 'gym', false);
    paintArea(cx + 35, cy - 27, cx + 35, cy - 25, 'path', true); // Entrancr
    // Decor: Small ponds
    paintCircle(cx + 42, cy - 31, 3, 'water', false);
    paintCircle(cx + 28, cy - 31, 2, 'water', false);

    // Gym 2 (Fire/Rock) - South East Corner of City
    // Near Rock Zone (Bottom Right)
    paintArea(cx + 30, cy + 30, cx + 40, cy + 38, 'gym', false);
    paintArea(cx + 35, cy + 25, cx + 35, cy + 30, 'path', true); // Entrance
    // Decor: Rocks
    paintCircle(cx + 42, cy + 34, 2, 'rock', true, 0);
    paintCircle(cx + 28, cy + 34, 2, 'rock', true, 0);

    // Gym 3 (Plant) - South West Corner of City
    // Near Forest Zone (Bottom Left)
    paintArea(cx - 40, cy + 30, cx - 30, cy + 38, 'gym', false);
    paintArea(cx - 35, cy + 25, cx - 35, cy + 30, 'path', true); // Entrance
    // Decor: Flowers/Tall Grass
    paintCircle(cx - 42, cy + 34, 3, 'tall-grass', true, 2);
    paintCircle(cx - 28, cy + 34, 3, 'tall-grass', true, 2);


    // === HOUSES ===
    // Organized along the avenues

    // North West Residential Block
    paintArea(cx - 45, cy - 33, cx - 39, cy - 28, 'house', false);
    paintArea(cx - 35, cy - 33, cx - 29, cy - 28, 'house', false);
    paintArea(cx - 45, cy - 15, cx - 39, cy - 10, 'house', false);
    paintArea(cx - 35, cy - 15, cx - 29, cy - 10, 'house', false);

    // North East Residential Block
    paintArea(cx + 29, cy - 15, cx + 35, cy - 10, 'house', false);
    paintArea(cx + 39, cy - 15, cx + 45, cy - 10, 'house', false);

    // South West Residential Block
    paintArea(cx - 35, cy + 10, cx - 29, cy + 15, 'house', false);

    // South East Residential Block
    paintArea(cx + 29, cy + 10, cx + 35, cy + 15, 'house', false);
    paintArea(cx + 39, cy + 10, cx + 45, cy + 15, 'house', false);


    // === CITY DECORATION ===
    // Trees lining the main roads
    // Vertical Main Road Trees
    for (let y = cy - 45; y <= cy + 45; y += 6) {
      if (Math.abs(y - cy) > 15) { // Try not to block plaza
        paintArea(cx - 6, y, cx - 6, y, 'tree', false);
        paintArea(cx + 5, y, cx + 5, y, 'tree', false);
      }
    }
    // Horizontal Main Road Trees
    for (let x = cx - 45; x <= cx + 45; x += 6) {
      if (Math.abs(x - cx) > 15) {
        paintArea(x, cy - 6, x, cy - 6, 'tree', false);
        paintArea(x, cy + 5, x, cy + 5, 'tree', false);
      }
    }


    // === ROUTES TO ZONES ===

    // To Water Zone (Northeast) - Connect from East Ave / North
    paintCurve(cx + 25, cy - 35, 160, 35, 3);

    // To Rock Zone (Southeast) - Connect from East Ave / South
    paintCurve(cx + 25, cy + 35, 165, 165, 3);

    // To Dark Grass Zone (Southwest) - Connect from West Ave / South
    paintCurve(cx - 25, cy + 35, 35, 165, 3);

    // To Electric Zone (Northwest) - Connect from West Ave / North
    paintCurve(cx - 25, cy - 35, 35, 35, 3);

    // Extra tall grass patches on routes
    paintCircle(140, 40, 5, 'tall-grass', true, 1);
    paintCircle(140, 150, 6, 'tall-grass', true, 1);
    paintCircle(50, 140, 5, 'tall-grass', true, 1);
    paintCircle(50, 50, 6, 'tall-grass', true, 1);

    // === OBSTACLES (Trees/rocks scattered naturally) ===
    for (let i = 0; i < 500; i++) {
      const rx = Math.floor(Math.random() * MAP_WIDTH);
      const ry = Math.floor(Math.random() * MAP_HEIGHT);
      const distToCenter = Math.sqrt((rx - cx) ** 2 + (ry - cy) ** 2);

      if (visMap[ry][rx] === 'grass' && distToCenter > 50) {
        visMap[ry][rx] = 'obstacle';
        colMap[ry][rx] = false;
        varMap[ry][rx] = 2;
      }
    }

    // Calculate path variants (9-slice)
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (visMap[y][x] === 'path') {
          const isPath = (dx: number, dy: number) => {
            const newX = x + dx;
            const newY = y + dy;
            if (newX < 0 || newX >= MAP_WIDTH || newY < 0 || newY >= MAP_HEIGHT) return false;
            return visMap[newY][newX] === 'path';
          };

          const n = isPath(0, -1);
          const s = isPath(0, 1);
          const w = isPath(-1, 0);
          const e = isPath(1, 0);

          let variant = 10;
          if (!n && !w) variant = 3;
          else if (!n && !e) variant = 5;
          else if (!s && !w) variant = 15;
          else if (!s && !e) variant = 17;
          else if (!n) variant = 4;
          else if (!s) variant = 16;
          else if (!w) variant = 9;
          else if (!e) variant = 11;
          else variant = 10;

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

    const colors: Record<TileType, string> = {
      'grass': '#9DD858',
      'tall-grass': '#558D47',
      'dark-grass': '#602A82',
      'path': '#D2D2D0',
      'rock': '#C45422',
      'water': '#1E56A1',
      'obstacle': '#689054',
      'parking': '#333333',
      'electric': '#FFD700', // Yellow for electric zone
      'building-main': '#bf5b4b',
      'building-lab': '#6a7c8f',
      'building-gym-grass': '#4caf50',
      'building-gym-water': '#2196f3',
      'building-gym-fire': '#f44336',
      'building-poke-center': '#e91e63',
      'poke-center': '#e91e63',
      'gym': '#888888',
      'house': '#bf5b4b',
      'field': '#6cb055',
      'track-border': '#d46a6a',
      'tree': '#006400',
      'gym-entrance': '#000000'
    };

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Track which tiles have been drawn as part of buildings
    const drawnBuildings = new Set<string>();

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const type = visualMap[y][x];
        const variant = variantMap[y][x];
        const destX = x * TILE_SIZE;
        const destY = y * TILE_SIZE;
        const tileKey = `${x},${y}`;

        if (imagesLoaded) {
          const SHEET_WIDTH = 620;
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

          // Draw base color
          if (type === 'grass' || type === 'tall-grass' || type === 'dark-grass' || type === 'obstacle') {
            ctx.fillStyle = '#9DD858';
          } else {
            ctx.fillStyle = colors[type] || '#FFFFFF';
          }
          ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);

          if (type === 'path') {
            const { sx, sy, sw, sh } = getPathSrc(variant);
            ctx.drawImage(pathImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (['tall-grass', 'dark-grass', 'obstacle'].includes(type)) {
            const { sx, sy, sw, sh } = getGrassSrc(variant);
            ctx.drawImage(grassImg.current, sx, sy, sw, sh, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'rock' || type === 'electric') {
            const ROCK_COLS = 5;
            const rockSx = (variant % ROCK_COLS) * TILE_SIZE;
            const rockSy = Math.floor(variant / ROCK_COLS) * TILE_SIZE;
            ctx.drawImage(rocksImg.current, rockSx, rockSy, TILE_SIZE, TILE_SIZE, destX, destY, TILE_SIZE, TILE_SIZE);
          } else if (type === 'parking') {
            ctx.strokeStyle = 'white';
            ctx.setLineDash([2, 2]);
            ctx.strokeRect(destX, destY, TILE_SIZE, TILE_SIZE);
            ctx.setLineDash([]);
          }
        } else {
          ctx.fillStyle = colors[type] || '#FF00FF';
          ctx.fillRect(destX, destY, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // Second pass: Draw buildings as complete sprites over their areas
    if (imagesLoaded) {
      const buildingAreas: { type: string; x: number; y: number; width: number; height: number }[] = [];
      const processedTiles = new Set<string>();

      // Find building areas
      for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
          const type = visualMap[y][x];
          const tileKey = `${x},${y}`;

          if (['poke-center', 'gym', 'house'].includes(type) && !processedTiles.has(tileKey)) {
            // Find the full extent of this building
            let maxX = x;
            let maxY = y;

            // Scan right
            while (maxX + 1 < MAP_WIDTH && visualMap[y][maxX + 1] === type) {
              maxX++;
            }

            // Scan down
            while (maxY + 1 < MAP_HEIGHT && visualMap[maxY + 1][x] === type) {
              maxY++;
            }

            const width = maxX - x + 1;
            const height = maxY - y + 1;

            buildingAreas.push({ type, x, y, width, height });

            // Mark all tiles in this building as processed
            for (let by = y; by <= maxY; by++) {
              for (let bx = x; bx <= maxX; bx++) {
                processedTiles.add(`${bx},${by}`);
              }
            }
          }
        }
      }

      // Draw each building sprite
      buildingAreas.forEach(building => {
        const destX = building.x * TILE_SIZE;
        const destY = building.y * TILE_SIZE;
        const destWidth = building.width * TILE_SIZE;
        const destHeight = building.height * TILE_SIZE;

        if (building.type === 'poke-center') {
          ctx.drawImage(pokemonCenterImg.current, destX, destY, destWidth, destHeight);
        } else if (building.type === 'gym') {
          ctx.drawImage(gymImg.current, destX, destY, destWidth, destHeight);
        } else if (building.type === 'house') {
          ctx.drawImage(houseImg.current, destX, destY, destWidth, destHeight);
        }
      });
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
      <div className="city-name">Ciudad Central</div>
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
