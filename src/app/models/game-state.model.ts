import { Ball } from './ball.model';

export interface GameState {
  balls: Ball[];
  currentPlayer: number;
  player1Score: number;
  player2Score: number;
  gamePhase: 'aiming' | 'moving';
  aimAngle: number;
  power: number;
}