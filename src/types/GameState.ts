export type GameScene =
  | 'intro'
  | 'mainMenu'
  | 'newGame'
  | 'nameSelection'
  | 'gameStart'
  | 'professorOak'
  | 'playerHouse'
  | 'cityMap'
  | 'pokedex';

export interface GameData {
  playerName: string;
  hasStarted: boolean;
  hasPokedex: boolean;
  cityPosition?: { x: number; y: number };
}
