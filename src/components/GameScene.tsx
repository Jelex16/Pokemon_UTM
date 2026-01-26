import { useState, useEffect, useCallback, useRef } from 'react';
import './GameScene.css';

interface GameSceneProps {
  playerName: string;
  onSceneComplete: () => void;
  onExitToCity?: () => void;
  onOpenPokedex?: () => void;
  hasPokedex?: boolean;
  onPokedexObtained?: () => void;
}

interface Dialog {
  speaker: string;
  text: string;
}

// Tamaño del tile (32px es el estándar de Pokémon)
const TILE_SIZE = 32;
const MAP_WIDTH = 20;
const MAP_HEIGHT = 15;
const PLAYER_SPEED = 2.5; // píxeles por frame para movimiento fluido (velocidad de caminar normal)

type Floor = 'second' | 'first';

export default function GameScene({ playerName, onSceneComplete, onExitToCity, onOpenPokedex, hasPokedex: initialHasPokedex = false, onPokedexObtained }: GameSceneProps) {
  const [currentDialogIndex, setCurrentDialogIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [scene, setScene] = useState<'house' | 'professor'>('house');
  const [canMove, setCanMove] = useState(false);
  const [currentFloor, setCurrentFloor] = useState<Floor>('second');
  const [hasPokedex, setHasPokedex] = useState(initialHasPokedex);

  // Posición del jugador en píxeles (movimiento fluido)
  const [playerPos, setPlayerPos] = useState({ x: 10 * TILE_SIZE + TILE_SIZE / 2, y: 2 * TILE_SIZE + TILE_SIZE / 2 });
  const playerPosRef = useRef(playerPos);
  // Mantener el ref sincronizado con el state inicial/externo si fuera necesario, 
  // pero aquí el loop es el dueño de la verdad.

  const keysPressed = useRef<Set<string>>(new Set());
  const [isTeleporting, setIsTeleporting] = useState(false);
  const requestRef = useRef<number>(0);

  // Crear mapas para cada piso
  const createSecondFloorMap = (): boolean[][] => {
    const map: boolean[][] = [];

    // Inicializar todo como no caminable
    for (let y = 0; y < MAP_HEIGHT; y++) {
      map[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        map[y][x] = false;
      }
    }

    // Área caminable (suelo del segundo piso)
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      for (let y = 1; y < MAP_HEIGHT - 1; y++) {
        map[y][x] = true;
      }
    }

    // Muebles segundo piso
    // Cama (centro izquierda)
    map[3][2] = false;
    map[3][3] = false;
    map[4][2] = false;
    map[4][3] = false;

    // Mesa de noche
    map[3][5] = false;
    map[4][5] = false;

    // Escritorio (derecha)
    map[2][15] = false;
    map[2][16] = false;
    map[3][15] = false;
    map[3][16] = false;

    // Silla
    map[4][15] = false;

    // Escaleras (arriba derecha) - caminable pero especial
    map[1][17] = true;
    map[1][18] = true;

    return map;
  };

  const createFirstFloorMap = (): boolean[][] => {
    const map: boolean[][] = [];

    // Inicializar todo como no caminable
    for (let y = 0; y < MAP_HEIGHT; y++) {
      map[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        map[y][x] = false;
      }
    }

    // Área caminable (suelo del primer piso)
    for (let x = 1; x < MAP_WIDTH - 1; x++) {
      for (let y = 1; y < MAP_HEIGHT - 1; y++) {
        map[y][x] = true;
      }
    }

    // Muebles primer piso
    // Sofá (izquierda)
    map[8][3] = false;
    map[8][4] = false;
    map[8][5] = false;

    // Mesa de centro
    map[10][9] = false;
    map[10][10] = false;
    map[11][9] = false;
    map[11][10] = false;

    // TV (derecha)
    map[3][16] = false;
    map[3][17] = false;

    // Escaleras (arriba derecha) - caminable pero especial
    map[1][17] = true;
    map[1][18] = true;

    // Puerta (abajo centro) - caminable pero especial
    map[13][9] = true;
    map[13][10] = true;

    // NPC posición (centro)
    // El NPC está en tile [7][10] pero no bloquea

    return map;
  };

  const secondFloorMap = createSecondFloorMap();
  const firstFloorMap = createFirstFloorMap();
  const currentMap = currentFloor === 'second' ? secondFloorMap : firstFloorMap;

  const houseDialogs: Dialog[] = [
    { speaker: 'Mamá', text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.' },
    { speaker: 'Mamá', text: 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.' },
    { speaker: 'Mamá', text: 'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.' }
  ];

  const npcDialogs: Dialog[] = [
    { speaker: 'Ayudante', text: `¡Hola ${playerName}! El Profesor Oak me pidió que te entregara esto.` },
    { speaker: 'Ayudante', text: '¡Es una Pokédex! Te ayudará a registrar todos los Pokémon que encuentres.' },
    { speaker: 'Ayudante', text: '¡Buena suerte en tu aventura!' }
  ];

  const npcPostPokedexDialogs: Dialog[] = [
    { speaker: 'Ayudante', text: '¡Usa la Pokédex sabiamente! ¡Atrápalos a todos!' }
  ];

  const professorDialogs: Dialog[] = [
    { speaker: 'Profesor Oak', text: `¡Ah, ${playerName}! ¡Perfecto que hayas venido!` },
    { speaker: 'Profesor Oak', text: 'Tengo algo muy especial para ti.' },
    { speaker: 'Profesor Oak', text: 'Elige tu primer Pokémon. ¡Será tu compañero de aventuras!' },
    { speaker: 'Profesor Oak', text: '¿Estás listo para comenzar tu viaje?' }
  ];

  const [activeDialogs, setActiveDialogs] = useState<Dialog[]>(houseDialogs);
  const [showNPCDialog, setShowNPCDialog] = useState(false);

  const dialogs = activeDialogs;

  // Efecto para mostrar el texto letra por letra
  useEffect(() => {
    if (canMove || currentDialogIndex < 0 || currentDialogIndex >= dialogs.length) {
      return;
    }

    const currentDialog = dialogs[currentDialogIndex];
    if (!currentDialog) return;

    setDisplayedText('');
    setIsTyping(true);

    let charIndex = 0;
    const typingInterval = setInterval(() => {
      if (charIndex < currentDialog.text.length) {
        setDisplayedText(currentDialog.text.slice(0, charIndex + 1));
        charIndex++;
      } else {
        setIsTyping(false);
        clearInterval(typingInterval);
      }
    }, 30);

    return () => clearInterval(typingInterval);
  }, [currentDialogIndex, dialogs.length, canMove]);

  // Convertir posición en píxeles a tile
  const pixelToTile = (pixel: number): number => {
    return Math.floor(pixel / TILE_SIZE);
  };

  // Convertir tile a posición en píxeles (centro del tile)
  const tileToPixel = (tile: number): number => {
    return tile * TILE_SIZE + TILE_SIZE / 2;
  };

  // Verificar colisión en píxeles (mejorado con límites más estrictos)
  const checkCollision = (x: number, y: number): boolean => {
    // Límites estrictos del mapa (paredes exteriores)
    const minX = TILE_SIZE; // Pared izquierda
    const maxX = (MAP_WIDTH - 1) * TILE_SIZE; // Pared derecha
    const minY = TILE_SIZE; // Pared superior
    const maxY = (MAP_HEIGHT - 1) * TILE_SIZE; // Pared inferior

    // Verificar límites del mapa (con margen para el tamaño del jugador)
    const playerRadius = TILE_SIZE / 2 - 1;
    if (x < minX + playerRadius ||
      x > maxX - playerRadius ||
      y < minY + playerRadius ||
      y > maxY - playerRadius) {
      return true; // Colisión con pared exterior
    }

    // Obtener el tile actual
    const tileX = pixelToTile(x);
    const tileY = pixelToTile(y);

    // Verificar límites del mapa (segunda verificación)
    if (tileX < 0 || tileX >= MAP_WIDTH || tileY < 0 || tileY >= MAP_HEIGHT) {
      return true; // Colisión con borde
    }

    // Verificar si el tile es caminable
    return !currentMap[tileY][tileX];
  };

  // Verificar si está en escaleras (en píxeles)
  const isOnStairs = (x: number, y: number): boolean => {
    const tileX = pixelToTile(x);
    const tileY = pixelToTile(y);
    return (tileX === 17 || tileX === 18) && tileY === 1;
  };

  // Verificar si está en la puerta
  const isOnDoor = (x: number, y: number): boolean => {
    if (currentFloor !== 'first') return false;
    const tileX = pixelToTile(x);
    const tileY = pixelToTile(y);
    return (tileX === 9 || tileX === 10) && tileY === 13;
  };

  // Verificar si está cerca del NPC
  const isNearNPC = (x: number, y: number): boolean => {
    if (currentFloor === 'first' && !hasPokedex) {
      const npcX = tileToPixel(10);
      const npcY = tileToPixel(7);
      const distance = Math.sqrt(Math.pow(x - npcX, 2) + Math.pow(y - npcY, 2));
      return distance < TILE_SIZE * 1.5; // Dentro de 1.5 tiles
    }
    return false;
  };

  // Sistema de movimiento continuo (solo 4 direcciones, sin diagonal)
  const movePlayer = useCallback((_time: number) => {
    if (!canMove || scene !== 'house' || isTeleporting) {
      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    // Controlar el frame rate si es necesario, o usar delta time
    // Por simplicidad mantenemos la lógica actual pero en el loop de animación

    // Si no hay teclas presionadas, no actualizar (excepto para mantener el loop)
    if (keysPressed.current.size === 0) {
      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    // Usar el ref como fuente de verdad para la física
    const currentPos = playerPosRef.current;
    let newX = currentPos.x;
    let newY = currentPos.y;
    let direction: 'up' | 'down' | 'left' | 'right' | null = null;

    const keys = keysPressed.current;

    // Prioridad: arriba > abajo > izquierda > derecha (solo una dirección a la vez)
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) {
      direction = 'up';
      newY = currentPos.y - PLAYER_SPEED;
    } else if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) {
      direction = 'down';
      newY = currentPos.y + PLAYER_SPEED;
    } else if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) {
      direction = 'left';
      newX = currentPos.x - PLAYER_SPEED;
    } else if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) {
      direction = 'right';
      newX = currentPos.x + PLAYER_SPEED;
    }

    if (!direction) {
      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    // Verificar colisiones solo en la dirección del movimiento
    let finalX = currentPos.x;
    let finalY = currentPos.y;

    if (direction === 'up' || direction === 'down') {
      // Movimiento vertical
      if (!checkCollision(currentPos.x, newY)) {
        finalY = newY;
      }
    } else {
      // Movimiento horizontal
      if (!checkCollision(newX, currentPos.y)) {
        finalX = newX;
      }
    }

    // Verificar escaleras (solo si realmente está sobre ellas y no está teleportando)
    if (isOnStairs(finalX, finalY) && !isTeleporting) {
      setIsTeleporting(true);
      // Teleport inmediato
      if (currentFloor === 'second') {
        setCurrentFloor('first');
        const nextPos = { x: finalX, y: TILE_SIZE * 1 + TILE_SIZE / 2 };
        playerPosRef.current = nextPos;
        setPlayerPos(nextPos);
      } else {
        setCurrentFloor('second');
        const nextPos = { x: finalX, y: TILE_SIZE * 1 + TILE_SIZE / 2 };
        playerPosRef.current = nextPos;
        setPlayerPos(nextPos);
      }
      // Permitir movimiento después de 200ms
      setTimeout(() => {
        setIsTeleporting(false);
      }, 200);

      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    // Verificar puerta (salir al mapa de la ciudad)
    if (isOnDoor(finalX, finalY)) {
      if (onExitToCity) {
        onExitToCity();
      } else {
        onSceneComplete();
      }
      // Detener el loop aquí ya que cambiamos de escena
      return;
    }

    // Verificar NPC
    if (isNearNPC(finalX, finalY)) {
      setCanMove(false);
      if (hasPokedex) {
        setActiveDialogs(npcPostPokedexDialogs);
      } else {
        setActiveDialogs(npcDialogs);
      }
      setCurrentDialogIndex(0);
      setShowNPCDialog(true);

      requestRef.current = requestAnimationFrame(movePlayer);
      return;
    }

    const nextPos = { x: finalX, y: finalY };
    playerPosRef.current = nextPos;
    setPlayerPos(nextPos);

    requestRef.current = requestAnimationFrame(movePlayer);
  }, [canMove, scene, currentFloor, hasPokedex, onSceneComplete, isTeleporting, checkCollision, isNearNPC, isOnDoor, isOnStairs, npcDialogs, onExitToCity]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(movePlayer);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [movePlayer]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (canMove && scene === 'house') {
      const movementKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D'];
      if (movementKeys.includes(e.key)) {
        e.preventDefault();
        keysPressed.current.add(e.key);
      }
    }
  }, [canMove, scene]);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    if (canMove && scene === 'house') {
      keysPressed.current.delete(e.key);
    }
  }, [canMove, scene]);

  const handleKeyPress = useCallback((e: KeyboardEvent) => {
    if (canMove) return;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();

      if (isTyping) {
        if (currentDialogIndex >= 0 && currentDialogIndex < dialogs.length) {
          const currentDialog = dialogs[currentDialogIndex];
          if (currentDialog) {
            setDisplayedText(currentDialog.text);
            setIsTyping(false);
          }
        }
        return;
      }

      if (currentDialogIndex >= 0 && currentDialogIndex < dialogs.length - 1) {
        setCurrentDialogIndex((prev) => prev + 1);
      } else if (currentDialogIndex === dialogs.length - 1) {
        if (showNPCDialog) {
          // Dar Pokédex
          setHasPokedex(true);
          if (onPokedexObtained) {
            onPokedexObtained();
          }
          setShowNPCDialog(false);
          setCanMove(true);
          setCurrentDialogIndex(-1);
        } else if (scene === 'house') {
          setCanMove(true);
          setCurrentDialogIndex(-1);
        } else {
          onSceneComplete();
        }
      }
    }
  }, [isTyping, currentDialogIndex, dialogs.length, scene, onSceneComplete, canMove, showNPCDialog]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keydown', handleKeyPress);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleKeyPress);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyPress, handleKeyUp]);

  const currentDialog = currentDialogIndex >= 0 && currentDialogIndex < dialogs.length
    ? dialogs[currentDialogIndex]
    : null;
  const showCursor = !isTyping && currentDialogIndex >= 0 && currentDialogIndex < dialogs.length;
  const showDialog = !canMove && currentDialogIndex >= 0 && currentDialogIndex < dialogs.length;

  // Detectar tipos de tiles para renderizado
  const getTileType = (x: number, y: number, floor: Floor) => {
    const map = floor === 'second' ? secondFloorMap : firstFloorMap;
    const isWalkable = map[y][x];

    if (!isWalkable) {
      // Muebles segundo piso
      if (floor === 'second') {
        if ((x === 2 || x === 3) && (y === 3 || y === 4)) return 'bed';
        if ((x === 5) && (y === 3 || y === 4)) return 'nightstand';
        if ((x === 15 || x === 16) && (y === 2 || y === 3)) return 'desk';
        if (x === 15 && y === 4) return 'chair';
      }
      // Muebles primer piso
      else {
        if ((x === 3 || x === 4 || x === 5) && y === 8) return 'sofa';
        if ((x === 9 || x === 10) && (y === 10 || y === 11)) return 'table';
        if ((x === 16 || x === 17) && y === 3) return 'tv';
      }
      return 'wall';
    }

    // Escaleras (esquina superior derecha en ambos pisos)
    if ((x === 17 || x === 18) && y === 1) return 'stairs';

    // Puerta (primer piso, abajo centro)
    if (floor === 'first' && (x === 9 || x === 10) && y === 13) return 'door';

    // NPC
    if (floor === 'first' && x === 10 && y === 7) return 'npc';

    return 'floor';
  };

  return (
    <div className={`game-scene scene-${scene}`}>
      <div className="scene-background">
        {scene === 'house' && (
          <div className="house-interior">
            <div className="floor-indicator">
              {currentFloor === 'second' ? '2F' : '1F'}
            </div>
            <div className="room-grid" style={{
              width: `${MAP_WIDTH * TILE_SIZE}px`,
              height: `${MAP_HEIGHT * TILE_SIZE}px`,
              gridTemplateColumns: `repeat(${MAP_WIDTH}, ${TILE_SIZE}px)`,
              gridTemplateRows: `repeat(${MAP_HEIGHT}, ${TILE_SIZE}px)`
            }}>
              {Array.from({ length: MAP_HEIGHT }).map((_, y) =>
                Array.from({ length: MAP_WIDTH }).map((_, x) => {
                  const tileType = getTileType(x, y, currentFloor);

                  return (
                    <div
                      key={`${x}-${y}`}
                      className={`tile tile-${tileType}`}
                    >
                      {tileType === 'npc' && currentFloor === 'first' && (
                        <div className="npc-sprite">👤</div>
                      )}
                    </div>
                  );
                })
              )}
              {/* Jugador renderizado sobre los tiles */}
              {canMove && (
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
              )}
            </div>
          </div>
        )}
        {scene === 'professor' && (
          <div className="laboratory">
            <div className="lab-room">
              <div className="lab-table"></div>
              <div className="lab-equipment"></div>
              <div className="professor-sprite">👨‍🔬</div>
            </div>
          </div>
        )}
      </div>

      {showDialog && (
        <div className="dialog-box">
          <div className="dialog-speaker">{currentDialog?.speaker}</div>
          <div className="dialog-text">
            {displayedText}
            {showCursor && <span className="text-cursor">_</span>}
          </div>
          {!isTyping && currentDialogIndex < dialogs.length && (
            <div className="dialog-continue">▶ Presiona ENTER</div>
          )}
        </div>
      )}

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
    </div>
  );
}
