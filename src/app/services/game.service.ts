import { Injectable, signal } from '@angular/core';
import { Ball } from '../models/ball.model';
import { GameState } from '../models/game-state.model';
import { AudioService } from './audio.service';

@Injectable({
  providedIn: 'root'
})
export class GameService {
  private readonly CANVAS_WIDTH = 800;
  private readonly CANVAS_HEIGHT = 450;
  private readonly BALL_RADIUS = 8;

  gameState = signal<GameState>(this.initializeGame());

  constructor(private audioService: AudioService) {}

  initializeGame(): GameState {
    return {
      balls: this.initializeBalls(),
      currentPlayer: 1,
      player1Score: 0,
      player2Score: 0,
      gamePhase: 'aiming',
      aimAngle: 0,
      power: 0
    };
  }

  private initializeBalls(): Ball[] {
    const balls: Ball[] = [];
    const startX = 200;
    const startY = this.CANVAS_HEIGHT / 2;
    
    // Cue ball
    balls.push(new Ball(0, 150, this.CANVAS_HEIGHT / 2));
    
    // Rack formation
    const rackStartX = 600;
    const rackStartY = this.CANVAS_HEIGHT / 2;
    const ballSpacing = this.BALL_RADIUS * 2.1;
    
    let ballId = 1;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        if (ballId <= 15) {
          const x = rackStartX + row * ballSpacing * 0.866; // 0.866 = cos(30°)
          const y = rackStartY + (col - row / 2) * ballSpacing;
          const isStripe = ballId > 8;
          balls.push(new Ball(ballId, x, y, isStripe));
          ballId++;
        }
      }
    }
    
    return balls;
  }

  resetGame(): void {
    this.gameState.set(this.initializeGame());
  }

  updateAimAngle(angle: number): void {
    this.gameState.update(state => ({ ...state, aimAngle: angle }));
  }

  updatePower(power: number): void {
    this.gameState.update(state => ({ ...state, power: power }));
  }

  shoot(): void {
    const state = this.gameState();
    const cueBall = state.balls.find(ball => ball.id === 0);
    
    if (cueBall && state.gamePhase === 'aiming') {
      const force = state.power * 0.8; // Increased from 0.5 to 0.8 for more powerful shots
      cueBall.vx = Math.cos(state.aimAngle) * force;
      cueBall.vy = Math.sin(state.aimAngle) * force;
      
      // Play cue hit sound based on power
      this.audioService.playCueHit(state.power);
      
      this.gameState.update(state => ({ 
        ...state, 
        gamePhase: 'moving',
        power: 0
      }));
    }
  }

  switchPlayer(): void {
    this.gameState.update(state => ({
      ...state,
      currentPlayer: state.currentPlayer === 1 ? 2 : 1,
      gamePhase: 'aiming'
    }));
  }

  addScore(points: number): void {
    this.gameState.update(state => {
      if (state.currentPlayer === 1) {
        return { ...state, player1Score: state.player1Score + points };
      } else {
        return { ...state, player2Score: state.player2Score + points };
      }
    });
  }

  setBalls(balls: Ball[]): void {
    this.gameState.update(state => ({ ...state, balls }));
  }
}