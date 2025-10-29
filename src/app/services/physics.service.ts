import { Injectable } from '@angular/core';
import { Ball } from '../models/ball.model';
import { AudioService } from './audio.service';

@Injectable({
  providedIn: 'root'
})
export class PhysicsService {
  private readonly COLLISION_DAMPING = 0.95;

  constructor(private audioService: AudioService) {}

  handleBallCollisions(balls: Ball[]): void {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const ball1 = balls[i];
        const ball2 = balls[j];

        if (!ball1.active || !ball2.active) continue;

        const dx = ball2.x - ball1.x;
        const dy = ball2.y - ball1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < ball1.radius + ball2.radius) {
          // Normalize collision vector
          const nx = dx / distance;
          const ny = dy / distance;

          // Relative velocity
          const dvx = ball2.vx - ball1.vx;
          const dvy = ball2.vy - ball1.vy;

          // Relative velocity in collision normal direction
          const dvn = dvx * nx + dvy * ny;

          // Do not resolve if velocities are separating
          if (dvn > 0) return;

          // Calculate collision intensity for sound
          const collisionIntensity = Math.min(1, Math.abs(dvn) / 10);

          // Collision impulse
          const impulse = 2 * dvn / (ball1.radius + ball2.radius);

          // Update velocities
          ball1.vx += impulse * ball2.radius * nx * this.COLLISION_DAMPING;
          ball1.vy += impulse * ball2.radius * ny * this.COLLISION_DAMPING;
          ball2.vx -= impulse * ball1.radius * nx * this.COLLISION_DAMPING;
          ball2.vy -= impulse * ball1.radius * ny * this.COLLISION_DAMPING;

          // Separate balls
          const overlap = ball1.radius + ball2.radius - distance;
          const separationX = nx * overlap * 0.5;
          const separationY = ny * overlap * 0.5;

          ball1.x -= separationX;
          ball1.y -= separationY;
          ball2.x += separationX;
          ball2.y += separationY;

          // Play collision sound
          this.audioService.playBallCollision(collisionIntensity);
        }
      }
    }
  }

  checkPockets(balls: Ball[], pockets: Array<{x: number, y: number}>, pocketRadius: number): number[] {
    const pocketedBalls: number[] = [];

    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i];
      if (!ball.active) continue;

      for (const pocket of pockets) {
        const dx = ball.x - pocket.x;
        const dy = ball.y - pocket.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < pocketRadius) {
          ball.active = false;
          pocketedBalls.push(ball.id);
          
          // Play pocket sound
          this.audioService.playBallPocket();
          break;
        }
      }
    }

    return pocketedBalls;
  }
}