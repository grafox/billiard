// ===== package.json =====
{
  "name": "billiard-game",
  "version": "1.0.0",
  "scripts": {
    "ng": "ng",
    "start": "ng serve",
    "build": "ng build"
  },
  "dependencies": {
    "@angular/animations": "^20.0.0",
    "@angular/common": "^20.0.0",
    "@angular/compiler": "^20.0.0",
    "@angular/core": "^20.0.0",
    "@angular/platform-browser": "^20.0.0",
    "@angular/platform-browser-dynamic": "^20.0.0",
    "rxjs": "^7.8.0",
    "tslib": "^2.3.0",
    "zone.js": "^0.15.0"
  }
}

// ===== src/main.ts =====
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent).catch(err => console.error(err));

// ===== src/app/app.component.ts =====
import { Component } from '@angular/core';
import { GameComponent } from './components/game/game.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GameComponent],
  template: '<app-game></app-game>',
  styles: []
})
export class AppComponent {}

// ===== src/app/models/ball.model.ts =====
export class Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isStripe: boolean;
  active: boolean;

  constructor(id: number, x: number, y: number, isStripe = false) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 8;
    this.isStripe = isStripe;
    this.active = true;
  }

  update(friction: number, damping: number, tableBounds: any): void {
    if (!this.active) return;

    this.x += this.vx;
    this.y += this.vy;
    this.vx *= friction;
    this.vy *= friction;

    if (Math.abs(this.vx) < 0.01) this.vx = 0;
    if (Math.abs(this.vy) < 0.01) this.vy = 0;

    if (this.x < tableBounds.minX) {
      this.x = tableBounds.minX;
      this.vx = -this.vx * damping;
    }
    if (this.x > tableBounds.maxX) {
      this.x = tableBounds.maxX;
      this.vx = -this.vx * damping;
    }
    if (this.y < tableBounds.minY) {
      this.y = tableBounds.minY;
      this.vy = -this.vy * damping;
    }
    if (this.y > tableBounds.maxY) {
      this.y = tableBounds.maxY;
      this.vy = -this.vy * damping;
    }
  }

  isMoving(): boolean {
    return Math.abs(this.vx) > 0.01 || Math.abs(this.vy) > 0.01;
  }
}

// ===== src/app/models/game-state.model.ts =====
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

// ===== src/app/services/physics.service.ts =====
import { Injectable } from '@angular/core';
import { Ball } from '../models/ball.model';

@Injectable({
  providedIn: 'root'
})
export class PhysicsService {
  private readonly COLLISION_DAMPING = 0.95;

  handleBallCollisions(balls: Ball[]): void {
    for (let i = 0; i < balls.length; i++) {
      if (!balls[i].active) continue;

      for (let j = i + 1; j < balls.length; j++) {
        if (!balls[j].active) continue;

        const dx = balls[j].x - balls[i].x;
        const dy = balls[j].y - balls[i].y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < balls[i].radius + balls[j].radius) {
          const angle = Math.atan2(dy, dx);
          const sin = Math.sin(angle);
          const cos = Math.cos(angle);

          const vx1 = balls[i].vx * cos + balls[i].vy * sin;
          const vy1 = balls[i].vy * cos - balls[i].vx * sin;
          const vx2 = balls[j].vx * cos + balls[j].vy * sin;
          const vy2 = balls[j].vy * cos - balls[j].vx * sin;

          const temp = vx1;
          balls[i].vx = (vx2 * cos - vy1 * sin) * this.COLLISION_DAMPING;
          balls[i].vy = (vy1 * cos + vx2 * sin) * this.COLLISION_DAMPING;
          balls[j].vx = (temp * cos - vy2 * sin) * this.COLLISION_DAMPING;
          balls[j].vy = (vy2 * cos + temp * sin) * this.COLLISION_DAMPING;

          const overlap = balls[i].radius + balls[j].radius - distance;
          const separateX = (overlap / 2) * cos;
          const separateY = (overlap / 2) * sin;

          balls[i].x -= separateX;
          balls[i].y -= separateY;
          balls[j].x += separateX;
          balls[j].y += separateY;
        }
      }
    }
  }

  checkPockets(balls: Ball[], pockets: Array<{x: number, y: number}>, pocketRadius: number): number[] {
    const pocketed: number[] = [];

    balls.forEach(ball => {
      if (!ball.active) return;

      pockets.forEach(pocket => {
        const dx = ball.x - pocket.x;
        const dy = ball.y - pocket.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < pocketRadius) {
          ball.active = false;
          pocketed.push(ball.id);
        }
      });
    });

    return pocketed;
  }
}

// ===== src/app/services/game.service.ts =====
import { Injectable, signal } from '@angular/core';
import { Ball } from '../models/ball.model';
import { GameState } from '../models/game-state.model';

@Injectable({
  providedIn: 'root'
})
export class GameService {
  private readonly CANVAS_WIDTH = 800;
  private readonly CANVAS_HEIGHT = 450;
  private readonly BALL_RADIUS = 8;

  gameState = signal<GameState>(this.initializeGame());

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
    const TABLE_PADDING = 40;

    balls.push(new Ball(0, this.CANVAS_WIDTH / 4, this.CANVAS_HEIGHT / 2, false));

    const rackX = (3 * this.CANVAS_WIDTH) / 4;
    const rackY = this.CANVAS_HEIGHT / 2;
    const spacing = this.BALL_RADIUS * 2.1;

    let ballId = 1;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        const x = rackX + row * spacing * 0.866;
        const y = rackY + (col - row / 2) * spacing;

        if (row === 2 && col === 1) {
          balls.push(new Ball(8, x, y, false));
        } else {
          const isStripe = ballId > 8;
          balls.push(new Ball(ballId, x, y, isStripe));
          ballId++;
          if (ballId === 8) ballId++;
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
    this.gameState.update(state => ({ ...state, power }));
  }

  shoot(): void {
    const state = this.gameState();
    const cueBall = state.balls.find(b => b.id === 0 && b.active);
    
    if (!cueBall || state.power === 0) return;

    const speed = (state.power / 20) * 15;
    cueBall.vx = Math.cos(state.aimAngle) * speed;
    cueBall.vy = Math.sin(state.aimAngle) * speed;

    this.gameState.update(state => ({ ...state, gamePhase: 'moving' }));
  }

  switchPlayer(): void {
    this.gameState.update(state => ({
      ...state,
      currentPlayer: state.currentPlayer === 1 ? 2 : 1,
      gamePhase: 'aiming',
      power: 0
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

// ===== src/app/components/game/game.component.ts =====
import { Component, ElementRef, ViewChild, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';
import { PhysicsService } from '../../services/physics.service';

@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.css']
})
export class GameComponent implements OnInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly CANVAS_WIDTH = 800;
  private readonly CANVAS_HEIGHT = 450;
  private readonly TABLE_PADDING = 40;
  private readonly FRICTION = 0.98;
  private readonly COLLISION_DAMPING = 0.95;
  private readonly POCKET_RADIUS = 15;
  private readonly CUE_LENGTH = 120;
  private readonly MAX_POWER = 20;

  private animationFrameId?: number;
  private powerInterval?: any;
  private ctx?: CanvasRenderingContext2D;

  showTrajectory = signal(true);

  private readonly POCKETS = [
    { x: this.TABLE_PADDING, y: this.TABLE_PADDING },
    { x: this.CANVAS_WIDTH / 2, y: this.TABLE_PADDING },
    { x: this.CANVAS_WIDTH - this.TABLE_PADDING, y: this.TABLE_PADDING },
    { x: this.TABLE_PADDING, y: this.CANVAS_HEIGHT - this.TABLE_PADDING },
    { x: this.CANVAS_WIDTH / 2, y: this.CANVAS_HEIGHT - this.TABLE_PADDING },
    { x: this.CANVAS_WIDTH - this.TABLE_PADDING, y: this.CANVAS_HEIGHT - this.TABLE_PADDING }
  ];

  private readonly BALL_COLORS: Record<number, string> = {
    0: '#F5F5DC', 1: '#FFD700', 2: '#0000CD', 3: '#DC143C',
    4: '#8B008B', 5: '#FF8C00', 6: '#228B22', 7: '#8B0000',
    8: '#000000', 9: '#FFD700', 10: '#0000CD', 11: '#DC143C',
    12: '#8B008B', 13: '#FF8C00', 14: '#228B22', 15: '#8B0000'
  };

  constructor(
    public gameService: GameService,
    private physicsService: PhysicsService
  ) {}

  ngOnInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d')!;
    this.startGameLoop();
  }

  ngOnDestroy(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    if (this.powerInterval) {
      clearInterval(this.powerInterval);
    }
  }

  private startGameLoop(): void {
    const loop = () => {
      const state = this.gameService.gameState();

      if (state.gamePhase === 'moving') {
        const balls = [...state.balls];
        const tableBounds = {
          minX: this.TABLE_PADDING + 8,
          maxX: this.CANVAS_WIDTH - this.TABLE_PADDING - 8,
          minY: this.TABLE_PADDING + 8,
          maxY: this.CANVAS_HEIGHT - this.TABLE_PADDING - 8
        };

        balls.forEach(ball => ball.update(this.FRICTION, this.COLLISION_DAMPING, tableBounds));
        this.physicsService.handleBallCollisions(balls);

        const pocketed = this.physicsService.checkPockets(balls, this.POCKETS, this.POCKET_RADIUS);
        if (pocketed.length > 0) {
          this.gameService.addScore(pocketed.length);
        }

        this.gameService.setBalls(balls);

        const allStopped = balls.every(ball => !ball.active || !ball.isMoving());
        if (allStopped) {
          this.gameService.switchPlayer();
        }
      }

      this.render();
      this.animationFrameId = requestAnimationFrame(loop);
    };

    loop();
  }

  private render(): void {
    if (!this.ctx) return;

    const state = this.gameService.gameState();
    this.ctx.clearRect(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);

    this.drawTable();
    state.balls.forEach(ball => this.drawBall(ball));
    this.drawCue();
    this.drawPowerMeter();
  }

  private drawTable(): void {
    if (!this.ctx) return;

    this.ctx.fillStyle = '#654321';
    this.ctx.fillRect(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);

    this.ctx.fillStyle = '#0B5F1E';
    this.ctx.fillRect(this.TABLE_PADDING, this.TABLE_PADDING,
      this.CANVAS_WIDTH - this.TABLE_PADDING * 2,
      this.CANVAS_HEIGHT - this.TABLE_PADDING * 2);

    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = 4;
    this.ctx.strokeRect(this.TABLE_PADDING, this.TABLE_PADDING,
      this.CANVAS_WIDTH - this.TABLE_PADDING * 2,
      this.CANVAS_HEIGHT - this.TABLE_PADDING * 2);

    this.ctx.fillStyle = '#000000';
    this.POCKETS.forEach(pocket => {
      this.ctx!.beginPath();
      this.ctx!.arc(pocket.x, pocket.y, this.POCKET_RADIUS, 0, Math.PI * 2);
      this.ctx!.fill();
    });
  }

  private drawBall(ball: any): void {
    if (!this.ctx || !ball.active) return;

    this.ctx.save();

    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    this.ctx.beginPath();
    this.ctx.arc(ball.x + 2, ball.y + 2, ball.radius, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = this.BALL_COLORS[ball.id] || '#FFFFFF';
    this.ctx.beginPath();
    this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.strokeStyle = '#333';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();

    if (ball.isStripe && ball.id !== 0) {
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.fillRect(ball.x - ball.radius, ball.y - 2, ball.radius * 2, 4);
    }

    if (ball.id !== 0) {
      this.ctx.fillStyle = ball.id === 8 || (ball.isStripe && ball.id > 8) ? '#FFFFFF' : '#000000';
      this.ctx.font = 'bold 8px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(ball.id.toString(), ball.x, ball.y);
    }

    this.ctx.restore();
  }

  private drawCue(): void {
    if (!this.ctx) return;

    const state = this.gameService.gameState();
    const cueBall = state.balls.find(b => b.id === 0 && b.active);
    if (!cueBall || state.gamePhase !== 'aiming') return;

    const angle = state.aimAngle;
    const startDistance = 8 + 5 + (state.power / this.MAX_POWER) * 20;
    const startX = cueBall.x - Math.cos(angle) * startDistance;
    const startY = cueBall.y - Math.sin(angle) * startDistance;
    const endX = startX - Math.cos(angle) * this.CUE_LENGTH;
    const endY = startY - Math.sin(angle) * this.CUE_LENGTH;

    this.ctx.strokeStyle = '#D2691E';
    this.ctx.lineWidth = 4;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    this.ctx.lineTo(endX, endY);
    this.ctx.stroke();

    this.ctx.strokeStyle = '#4169E1';
    this.ctx.lineWidth = 6;
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    this.ctx.lineTo(startX - Math.cos(angle) * 15, startY - Math.sin(angle) * 15);
    this.ctx.stroke();

    if (this.showTrajectory()) {
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([5, 5]);
      this.ctx.beginPath();
      this.ctx.moveTo(cueBall.x, cueBall.y);
      this.ctx.lineTo(cueBall.x + Math.cos(angle) * 200, cueBall.y + Math.sin(angle) * 200);
      this.ctx.stroke();
      this.ctx.setLineDash([]);
    }
  }

  private drawPowerMeter(): void {
    if (!this.ctx) return;

    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    const meterX = 20;
    const meterY = this.CANVAS_HEIGHT - 60;
    const meterWidth = 30;
    const meterHeight = 150;

    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.ctx.fillRect(meterX, meterY, meterWidth, meterHeight);

    const powerHeight = (state.power / this.MAX_POWER) * meterHeight;
    const gradient = this.ctx.createLinearGradient(meterX, meterY + meterHeight, meterX, meterY);
    gradient.addColorStop(0, '#00FF00');
    gradient.addColorStop(0.5, '#FFFF00');
    gradient.addColorStop(1, '#FF0000');

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(meterX, meterY + meterHeight - powerHeight, meterWidth, powerHeight);

    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(meterX, meterY, meterWidth, meterHeight);

    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 12px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('POWER', meterX + meterWidth / 2, meterY - 10);
  }

  onMouseMove(event: MouseEvent): void {
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const cueBall = state.balls.find(b => b.id === 0 && b.active);
    if (cueBall) {
      const angle = Math.atan2(y - cueBall.y, x - cueBall.x);
      this.gameService.updateAimAngle(angle);
    }
  }

  onMouseDown(): void {
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    this.gameService.updatePower(0);
    this.powerInterval = setInterval(() => {
      const currentPower = this.gameService.gameState().power;
      if (currentPower >= this.MAX_POWER) {
        clearInterval(this.powerInterval);
        this.powerInterval = null;
      } else {
        this.gameService.updatePower(currentPower + 0.5);
      }
    }, 50);
  }

  onMouseUp(): void {
    if (this.powerInterval) {
      clearInterval(this.powerInterval);
      this.powerInterval = null;
      this.gameService.shoot();
    }
  }

  toggleTrajectory(): void {
    this.showTrajectory.update(v => !v);
  }

  resetGame(): void {
    this.gameService.resetGame();
  }
}

// ===== src/app/components/game/game.component.html =====
<div class="game-container">
  <div class="game-card">
    <div class="header">
      <div class="title">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
          <circle cx="12" cy="12" r="10"/>
        </svg>
        <h1>Billiard</h1>
      </div>
      
      <div class="controls">
        <button 
          (click)="toggleTrajectory()" 
          [class.active]="showTrajectory()"
          class="btn-icon"
          title="Toggle Trajectory">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <circle cx="12" cy="12" r="6"/>
            <circle cx="12" cy="12" r="2"/>
          </svg>
        </button>
        <button 
          (click)="resetGame()" 
          class="btn-icon"
          title="Reset Game">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="scoreboard">
      <div class="player-card" [class.active]="gameService.gameState().currentPlayer === 1">
        <div class="player-info">
          <div class="player-label">Player 1</div>
          <div class="player-score">{{ gameService.gameState().player1Score }}</div>
        </div>
        @if (gameService.gameState().currentPlayer === 1) {
          <div class="pulse-indicator"></div>
        }
      </div>
      
      <div class="player-card" [class.active]="gameService.gameState().currentPlayer === 2">
        <div class="player-info">
          <div class="player-label">Player 2</div>
          <div class="player-score">{{ gameService.gameState().player2Score }}</div>
        </div>
        @if (gameService.gameState().currentPlayer === 2) {
          <div class="pulse-indicator"></div>
        }
      </div>
    </div>

    <canvas 
      #canvas
      [width]="800"
      [height]="450"
      (mousemove)="onMouseMove($event)"
      (mousedown)="onMouseDown()"
      (mouseup)="onMouseUp()"
      (mouseleave)="onMouseUp()"
      class="game-canvas">
    </canvas>

    <div class="instructions">
      <h3>How to Play</h3>
      <ul>
        <li>• Move mouse to aim the cue stick</li>
        <li>• Click and hold to charge power, release to shoot</li>
        <li>• Pocket balls to score points</li>
        <li>• Players alternate turns after all balls stop moving</li>
      </ul>
    </div>
  </div>
</div>

// ===== src/app/components/game/game.component.css =====
.game-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #1e293b 0%, #334155 50%, #1e293b 100%);
  padding: 1rem;
}

.game-card {
  background: #1e293b;
  border-radius: 12px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
  padding: 1.5rem;
  max-width: 900px;
  width: 100%;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.title .icon {
  color: #4ade80;
}

.title h1 {
  font-size: 1.875rem;
  font-weight: bold;
  color: white;
  margin: 0;
}

.controls {
  display: flex;
  gap: 0.5rem;
}

.btn-icon {
  padding: 0.5rem;
  background: #334155;
  color: #cbd5e1;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-icon:hover {
  background: #475569;
}

.btn-icon.active {
  background: #2563eb;
  color: white;
}

.scoreboard {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.player-card {
  padding: 1rem;
  background: #334155;
  border-radius: 8px;
  transition: all 0.3s;
}

.player-card.active {
  background: #2563eb;
  box-shadow: 0 0 20px rgba(37, 99, 235, 0.5);
}

.player-card:last-child.active {
  background: #dc2626;
  box-shadow: 0 0 20px rgba(220, 38, 38, 0.5);
}

.player-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.player-label {
  font-size: 0.875rem;
  color: #cbd5e1;
}

.player-score {
  font-size: 1.875rem;
  font-weight: bold;
  color: white;
}

.pulse-indicator {
  width: 12px;
  height: 12px;
  background: #4ade80;
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
  margin-top: 0.5rem;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.game-canvas {
  width: 100%;
  border: 4px solid #334155;
  border-radius: 8px;
  cursor: crosshair;
  display: block;
  max-width: 100%;
  height: auto;
}

.instructions {
  margin-top: 1.5rem;
  padding: 1rem;
  background: #334155