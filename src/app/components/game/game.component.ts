import { Component, ElementRef, ViewChild, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';
import { PhysicsService } from '../../services/physics.service';
import { AudioService } from '../../services/audio.service';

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
  private readonly MAX_POWER = 40; // Increased from 20 to 40 for more powerful shots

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
    private physicsService: PhysicsService,
    public audioService: AudioService
  ) {}

  ngOnInit(): void {
    this.ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.startGameLoop();
    
    // Initialize audio on first user interaction
    this.audioService.initializeOnUserInteraction();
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
    const gameLoop = () => {
      const state = this.gameService.gameState();
      
      if (state.gamePhase === 'moving') {
        // Update ball physics
        const tableBounds = {
          left: this.TABLE_PADDING,
          right: this.CANVAS_WIDTH - this.TABLE_PADDING,
          top: this.TABLE_PADDING,
          bottom: this.CANVAS_HEIGHT - this.TABLE_PADDING
        };

        state.balls.forEach(ball => {
          if (ball.active) {
            ball.update(this.FRICTION, this.COLLISION_DAMPING, tableBounds, (intensity) => {
              this.audioService.playRailBounce(intensity);
            });
          }
        });

        // Handle collisions
        this.physicsService.handleBallCollisions(state.balls);

        // Check for pocketed balls
        const pocketedBalls = this.physicsService.checkPockets(state.balls, this.POCKETS, this.POCKET_RADIUS);
        if (pocketedBalls.length > 0) {
          this.gameService.addScore(pocketedBalls.length * 10);
        }

        // Check if all balls have stopped
        const ballsMoving = state.balls.some(ball => ball.active && ball.isMoving());
        if (!ballsMoving) {
          this.gameService.switchPlayer();
        }

        this.gameService.setBalls([...state.balls]);
      }

      this.render();
      this.animationFrameId = requestAnimationFrame(gameLoop);
    };

    gameLoop();
  }

  private render(): void {
    if (!this.ctx) return;

    this.ctx.clearRect(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
    this.drawTable();
    
    const state = this.gameService.gameState();
    state.balls.forEach(ball => {
      if (ball.active) {
        this.drawBall(ball);
      }
    });

    if (state.gamePhase === 'aiming') {
      this.drawCue();
      this.drawPowerMeter();
    }
  }

  private drawTable(): void {
    if (!this.ctx) return;

    // Table surface
    this.ctx.fillStyle = '#0F5132';
    this.ctx.fillRect(this.TABLE_PADDING, this.TABLE_PADDING, 
                     this.CANVAS_WIDTH - 2 * this.TABLE_PADDING, 
                     this.CANVAS_HEIGHT - 2 * this.TABLE_PADDING);

    // Table border
    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = 8;
    this.ctx.strokeRect(this.TABLE_PADDING - 4, this.TABLE_PADDING - 4, 
                       this.CANVAS_WIDTH - 2 * this.TABLE_PADDING + 8, 
                       this.CANVAS_HEIGHT - 2 * this.TABLE_PADDING + 8);

    // Draw pockets
    this.ctx.fillStyle = '#000000';
    this.POCKETS.forEach(pocket => {
      this.ctx!.beginPath();
      this.ctx!.arc(pocket.x, pocket.y, this.POCKET_RADIUS, 0, 2 * Math.PI);
      this.ctx!.fill();
    });
  }

  private drawBall(ball: any): void {
    if (!this.ctx) return;

    this.ctx.save();
    
    // Ball shadow
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    this.ctx.beginPath();
    this.ctx.arc(ball.x + 2, ball.y + 2, ball.radius, 0, 2 * Math.PI);
    this.ctx.fill();

    // Ball body
    this.ctx.fillStyle = this.BALL_COLORS[ball.id] || '#FFFFFF';
    this.ctx.beginPath();
    this.ctx.arc(ball.x, ball.y, ball.radius, 0, 2 * Math.PI);
    this.ctx.fill();

    // Ball highlight
    const gradient = this.ctx.createRadialGradient(
      ball.x - 3, ball.y - 3, 0,
      ball.x - 3, ball.y - 3, ball.radius
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.arc(ball.x, ball.y, ball.radius, 0, 2 * Math.PI);
    this.ctx.fill();

    // Ball number
    if (ball.id > 0) {
      this.ctx.fillStyle = ball.id > 8 ? '#FFFFFF' : '#000000';
      this.ctx.font = 'bold 10px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(ball.id.toString(), ball.x, ball.y);
    }

    // Stripe pattern for striped balls
    if (ball.isStripe && ball.id > 8) {
      this.ctx.strokeStyle = '#FFFFFF';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(ball.x, ball.y, ball.radius * 0.6, 0, 2 * Math.PI);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  private drawCue(): void {
    if (!this.ctx) return;

    const state = this.gameService.gameState();
    const cueBall = state.balls.find(ball => ball.id === 0);
    
    if (!cueBall || !cueBall.active) return;

    const distance = this.CUE_LENGTH + state.power * 2;
    const endX = cueBall.x - Math.cos(state.aimAngle) * distance;
    const endY = cueBall.y - Math.sin(state.aimAngle) * distance;

    // Cue stick
    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = 6;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(cueBall.x - Math.cos(state.aimAngle) * (cueBall.radius + 10), 
                   cueBall.y - Math.sin(state.aimAngle) * (cueBall.radius + 10));
    this.ctx.lineTo(endX, endY);
    this.ctx.stroke();

    // Trajectory line
    if (this.showTrajectory()) {
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([5, 5]);
      this.ctx.beginPath();
      this.ctx.moveTo(cueBall.x, cueBall.y);
      this.ctx.lineTo(cueBall.x + Math.cos(state.aimAngle) * 100, 
                     cueBall.y + Math.sin(state.aimAngle) * 100);
      this.ctx.stroke();
      this.ctx.setLineDash([]);
    }
  }

  private drawPowerMeter(): void {
    if (!this.ctx) return;

    const state = this.gameService.gameState();
    const meterX = 20;
    const meterY = this.CANVAS_HEIGHT - 100;
    const meterWidth = 20;
    const meterHeight = 80;

    // Meter background
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.ctx.fillRect(meterX, meterY, meterWidth, meterHeight);

    // Power level
    const powerHeight = (state.power / this.MAX_POWER) * meterHeight;
    const powerColor = state.power < this.MAX_POWER * 0.5 ? '#00FF00' : 
                      state.power < this.MAX_POWER * 0.8 ? '#FFFF00' : '#FF0000';
    
    this.ctx.fillStyle = powerColor;
    this.ctx.fillRect(meterX, meterY + meterHeight - powerHeight, meterWidth, powerHeight);

    // Meter border
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(meterX, meterY, meterWidth, meterHeight);

    // Power label
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = '12px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('Power', meterX + meterWidth / 2, meterY - 10);
  }

  onMouseMove(event: MouseEvent): void {
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const cueBall = state.balls.find(ball => ball.id === 0);
    if (cueBall && cueBall.active) {
      const angle = Math.atan2(mouseY - cueBall.y, mouseX - cueBall.x);
      this.gameService.updateAimAngle(angle);
    }
  }

  onMouseDown(): void {
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    this.powerInterval = setInterval(() => {
      const currentState = this.gameService.gameState();
      if (currentState.power < this.MAX_POWER) {
        this.gameService.updatePower(currentState.power + 1.0); // Increased from 0.5 to 1.0 for faster power buildup
      }
    }, 50);
  }

  onMouseUp(): void {
    if (this.powerInterval) {
      clearInterval(this.powerInterval);
      this.powerInterval = null;
    }

    const state = this.gameService.gameState();
    if (state.power > 0) {
      this.gameService.shoot();
    }
  }

  // Touch event handlers for mobile support
  onTouchStart(event: TouchEvent): void {
    event.preventDefault(); // Prevent default touch behaviors like scrolling
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    // Handle touch like mouse down
    this.onMouseDown();
  }

  onTouchMove(event: TouchEvent): void {
    event.preventDefault(); // Prevent default touch behaviors like scrolling
    const state = this.gameService.gameState();
    if (state.gamePhase !== 'aiming') return;

    if (event.touches.length > 0) {
      const touch = event.touches[0];
      const rect = this.canvasRef.nativeElement.getBoundingClientRect();
      const touchX = touch.clientX - rect.left;
      const touchY = touch.clientY - rect.top;

      const cueBall = state.balls.find(ball => ball.id === 0);
      if (cueBall && cueBall.active) {
        const angle = Math.atan2(touchY - cueBall.y, touchX - cueBall.x);
        this.gameService.updateAimAngle(angle);
      }
    }
  }

  onTouchEnd(event: TouchEvent): void {
    event.preventDefault(); // Prevent default touch behaviors like scrolling
    
    // Handle touch like mouse up
    this.onMouseUp();
  }

  toggleTrajectory(): void {
    this.showTrajectory.update(show => !show);
  }

  resetGame(): void {
    this.gameService.resetGame();
  }

  toggleMute(): void {
    this.audioService.toggleMute();
  }
}