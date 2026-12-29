import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  ViewChild,
} from '@angular/core';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  shape: 'petal' | 'confetti' | 'dot';
  life: number;
}

/**
 * Explosión puntual de pétalos y confeti amarillo/turquesa en Canvas 2D.
 * Se detiene automáticamente al terminar y libera recursos en OnDestroy.
 */
@Component({
  selector: 'app-confetti-canvas',
  standalone: true,
  template: `<canvas #canvas class="confetti-layer" aria-hidden="true"></canvas>`,
  styles: `
    .confetti-layer {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 60;
    }
  `,
})
export class ConfettiCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() colors: string[] = ['#FFD43B', '#FFB800', '#25D5C4', '#75B84B', '#FFFDF3'];
  @Input() count = 78;

  private rafId = 0;
  private particles: Particle[] = [];

  ngAfterViewInit(): void {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const originX = width * 0.5;
    const originY = height * 0.42;

    this.particles = Array.from({ length: this.count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / this.count + (Math.random() - 0.5) * 0.4;
      const speed = 3.2 + Math.random() * 8.5;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.8,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: this.colors[i % this.colors.length],
        shape: i % 3 === 0 ? 'petal' : i % 3 === 1 ? 'confetti' : 'dot',
        life: 1,
      };
    });

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;
      for (const p of this.particles) {
        p.vy += 0.17;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.life -= 0.0085;
        if (p.life <= 0) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.42, p.size * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'confetti') {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (alive > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  ngOnDestroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
