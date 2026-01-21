import { useState, useEffect, useCallback } from 'react';
import './CityMap.css';

interface CityMapProps {
  playerName: string;
  hasPokedex?: boolean;
  onOpenPokedex?: () => void;
}

const TILE_SIZE = 32;
const MAP_WIDTH = 30;
const MAP_HEIGHT = 20;

export default function CityMap({ playerName, hasPokedex = false, onOpenPokedex }: CityMapProps) {
  const [playerPos, setPlayerPos] = useState({ 
    x: 15 * TILE_SIZE + TILE_SIZE / 2, 
    y: 18 * TILE_SIZE + TILE_SIZE / 2 
  });
  const [keysPressed, setKeysPressed] = useState<Set<string>>(new Set());
  const PLAYER_SPEED = 2.5;

  const createCityMap = (): boolean[][] => {
    const map: boolean[][] = [];
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      map[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        map[y][x] = false;
      }
    }
    
    for (let x = 2; x < MAP_WIDTH - 2; x++) {
      map[10][x] = true;
      map[11][x] = true;
    }
    
    // Camino vertical central
    for (let y = 2; y < MAP_HEIGHT - 2; y++) {
      map[y][15] = true;
      map[y][16] = true;
    }
    

    for (let x = 5; x < 12; x++) {
      map[16][x] = true;
      map[17][x] = true;
    }
    for (let y = 14; y < 18; y++) {
      map[y][5] = true;
      map[y][6] = true;
    }
    
    for (let x = 3; x < 8; x++) {
      map[3][x] = true;
      map[4][x] = true;
    }
    for (let y = 1; y < 5; y++) {
      map[y][3] = true;
      map[y][4] = true;
    }
    

    for (let x = 22; x < 27; x++) {
      map[3][x] = true;
      map[4][x] = true;
    }
    for (let y = 1; y < 5; y++) {
      map[y][22] = true;
      map[y][23] = true;
    }
    
    for (let x = 12; x < 18; x++) {
      map[2][x] = true;
      map[3][x] = true;
    }
    for (let y = 0; y < 4; y++) {
      map[y][12] = true;
      map[y][13] = true;
    }
    
    return map;
  };

  const cityMap = createCityMap();

  const pixelToTile = (pixel: number): number => {
    return Math.floor(pixel / TILE_SIZE);
  };

  const checkCollision = (x: number, y: number): boolean => {
    const minX = TILE_SIZE;
    const maxX = (MAP_WIDTH - 1) * TILE_SIZE;
    const minY = TILE_SIZE;
    const maxY = (MAP_HEIGHT - 1) * TILE_SIZE;
    
    const playerRadius = TILE_SIZE / 2 - 1;
    if (x < minX + playerRadius || 
        x > maxX - playerRadius ||
        y < minY + playerRadius || 
        y > maxY - playerRadius) {
      return true;
    }
    
    const tileX = pixelToTile(x);
    const tileY = pixelToTile(y);
    
    if (tileX < 0 || tileX >= MAP_WIDTH || tileY < 0 || tileY >= MAP_HEIGHT) {
      return true;
    }
    
    return !cityMap[tileY][tileX];
  };

  useEffect(() => {
    if (keysPressed.size === 0) return;
    
    const moveInterval = setInterval(() => {
      setPlayerPos((prev) => {
        let newX = prev.x;
        let newY = prev.y;
        let direction: 'up' | 'down' | 'left' | 'right' | null = null;
        
        if (keysPressed.has('ArrowUp') || keysPressed.has('w') || keysPressed.has('W')) {
          direction = 'up';
          newY = prev.y - PLAYER_SPEED;
        } else if (keysPressed.has('ArrowDown') || keysPressed.has('s') || keysPressed.has('S')) {
          direction = 'down';
          newY = prev.y + PLAYER_SPEED;
        } else if (keysPressed.has('ArrowLeft') || keysPressed.has('a') || keysPressed.has('A')) {
          direction = 'left';
          newX = prev.x - PLAYER_SPEED;
        } else if (keysPressed.has('ArrowRight') || keysPressed.has('d') || keysPressed.has('D')) {
          direction = 'right';
          newX = prev.x + PLAYER_SPEED;
        }
        
        if (!direction) return prev;
        
        let finalX = prev.x;
        let finalY = prev.y;
        
        if (direction === 'up' || direction === 'down') {
          if (!checkCollision(prev.x, newY)) {
            finalY = newY;
          }
        } else {
          if (!checkCollision(newX, prev.y)) {
            finalX = newX;
          }
        }
        
        return { x: finalX, y: finalY };
      });
    }, 16);
    
    return () => clearInterval(moveInterval);
  }, [keysPressed]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const movementKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D'];
    if (movementKeys.includes(e.key)) {
      e.preventDefault();
      setKeysPressed((prev) => new Set(prev).add(e.key));
    }
  }, []);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    setKeysPressed((prev) => {
      const newSet = new Set(prev);
      newSet.delete(e.key);
      return newSet;
    });
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  const getTileType = (x: number, y: number): string => {
    const isWalkable = cityMap[y][x];
    
    if (!isWalkable) {
      return 'grass';
    }
    
    return 'path';
  };

  return (
    <div className="city-map">
      <div className="city-name">Pueblo Paleta</div>
      {/* Barra de herramientas */}
      {hasPokedex && (
        <div className="toolbar">
          <div 
            className="toolbar-item pokedex-tool"
            onClick={() => {
              if (onOpenPokedex) {
                onOpenPokedex();
              }
            }}
          >
            <div className="tool-icon">📱</div>
            <div className="tool-label">Pokédex</div>
          </div>
        </div>
      )}
      <div className="city-grid" style={{
        width: `${MAP_WIDTH * TILE_SIZE}px`,
        height: `${MAP_HEIGHT * TILE_SIZE}px`,
        gridTemplateColumns: `repeat(${MAP_WIDTH}, ${TILE_SIZE}px)`,
        gridTemplateRows: `repeat(${MAP_HEIGHT}, ${TILE_SIZE}px)`
      }}>
        {Array.from({ length: MAP_HEIGHT }).map((_, y) =>
          Array.from({ length: MAP_WIDTH }).map((_, x) => {
            const tileType = getTileType(x, y);
            
            return (
              <div
                key={`${x}-${y}`}
                className={`tile tile-${tileType}`}
              />
            );
          })
        )}
        {/* Jugador */}
        <div 
          className="player-sprite"
          style={{
            position: 'absolute',
            left: `${playerPos.x - TILE_SIZE / 2}px`,
            top: `${playerPos.y - TILE_SIZE / 2}px`,
            transition: 'none'
          }}
        >
          <div className="player-box"></div>
        </div>
      </div>
    </div>
  );
}
