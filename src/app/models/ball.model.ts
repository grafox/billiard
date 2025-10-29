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

  update(friction: number, damping: number, tableBounds: any, onRailBounce?: (intensity: number) => void): void {
    this.vx *= friction;
    this.vy *= friction;

    this.x += this.vx;
    this.y += this.vy;

    // Bounce off walls
    if (this.x - this.radius <= tableBounds.left || this.x + this.radius >= tableBounds.right) {
      const bounceIntensity = Math.min(1, Math.abs(this.vx) / 10);
      this.vx *= -damping;
      if (this.x - this.radius <= tableBounds.left) {
        this.x = tableBounds.left + this.radius;
      } else {
        this.x = tableBounds.right - this.radius;
      }
      // Play rail bounce sound
      if (onRailBounce && bounceIntensity > 0.1) {
        onRailBounce(bounceIntensity);
      }
    }

    if (this.y - this.radius <= tableBounds.top || this.y + this.radius >= tableBounds.bottom) {
      const bounceIntensity = Math.min(1, Math.abs(this.vy) / 10);
      this.vy *= -damping;
      if (this.y - this.radius <= tableBounds.top) {
        this.y = tableBounds.top + this.radius;
      } else {
        this.y = tableBounds.bottom - this.radius;
      }
      // Play rail bounce sound
      if (onRailBounce && bounceIntensity > 0.1) {
        onRailBounce(bounceIntensity);
      }
    }
  }

  isMoving(): boolean {
    return Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1;
  }
}