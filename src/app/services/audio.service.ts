import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AudioService {
  private audioContext?: AudioContext;
  private muted = false;
  private initialized = false;

  constructor() {}

  // Initialize audio context on first user interaction
  initializeOnUserInteraction(): void {
    if (!this.initialized) {
      document.addEventListener('click', () => this.initializeAudio(), { once: true });
      document.addEventListener('keydown', () => this.initializeAudio(), { once: true });
    }
  }

  private initializeAudio(): void {
    if (!this.initialized) {
      try {
        this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        this.initialized = true;
      } catch (error) {
        console.warn('Audio context initialization failed:', error);
      }
    }
  }

  private createTone(frequency: number, duration: number, volume: number = 0.1): void {
    if (!this.audioContext || this.muted) return;

    try {
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + duration);
    } catch (error) {
      console.warn('Audio playback failed:', error);
    }
  }

  playBallCollision(intensity: number): void {
    // Higher intensity = higher pitch and volume
    const frequency = 200 + (intensity * 300);
    const volume = Math.min(0.3, 0.05 + (intensity * 0.2));
    this.createTone(frequency, 0.1, volume);
  }

  playCueHit(power: number): void {
    // Power-based cue hit sound
    const frequency = 150 + (power * 10);
    const volume = Math.min(0.4, 0.1 + (power * 0.01));
    this.createTone(frequency, 0.15, volume);
  }

  playBallPocket(): void {
    // Satisfying pocket sound
    this.createTone(300, 0.2, 0.2);
    setTimeout(() => this.createTone(200, 0.3, 0.15), 100);
  }

  playRailBounce(intensity: number): void {
    // Sharp bounce sound
    const frequency = 400 + (intensity * 200);
    const volume = Math.min(0.2, 0.03 + (intensity * 0.1));
    this.createTone(frequency, 0.08, volume);
  }

  toggleMute(): void {
    this.muted = !this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }
}