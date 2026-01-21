export type TileType = 'floor' | 'wall' | 'furniture' | 'door' | 'window';

export interface Tile {
  type: TileType;
  walkable: boolean;
  x: number;
  y: number;
}

export interface MapData {
  width: number;
  height: number;
  tileSize: number;
  tiles: Tile[][];
}
