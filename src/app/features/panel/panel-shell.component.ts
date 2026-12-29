import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-panel-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, SunflowerMarkComponent],
  template: `
    @if (!store.creatorUnlocked()) {
      <main class="lock-screen">
        <div class="lock-card">
          <app-sunflower-mark [size]="96" [bloom]="true" />
          <h1>Panel privado · {{ store.settings().appName }}</h1>
          <p>Introduce tu clave local para gestionar tus invitaciones y recuerdos.</p>
          <input
            type="password"
            class="luma-input"
            placeholder="Clave de acceso"
            [(ngModel)]="passcodeInput"
            (keydown.enter)="tryUnlock()"
          />
          @if (lockError()) {
            <p class="lock-err">{{ lockError() }}</p>
          }
          <button type="button" class="luma-btn luma-btn--primary" (click)="tryUnlock()">
            Entrar al panel
          </button>
        </div>
      </main>
    } @else {
      <div class="panel-layout">
        <!-- Navegación lateral (escritorio) -->
        <aside class="panel-side" aria-label="Navegación principal del panel">
          <a routerLink="/" class="side-brand">
            <app-sunflower-mark [size]="38" [spin]="false" [bloom]="false" />
            <span>{{ store.settings().appName }}</span>
          </a>

          <nav class="side-nav">
            @for (item of navItems; track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="is-active"
                [routerLinkActiveOptions]="{ exact: item.exact }"
                class="side-link"
              >
                <span class="nav-ico" aria-hidden="true">{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </a>
            }
          </nav>

          <div class="side-footer">
            <div class="mode-badge" [class.mode-badge--remote]="store.persistenceMode() === 'SUPABASE_CONFIGURED'">
              <span class="mode-dot"></span>
              <span>{{ store.persistenceMode() === 'SUPABASE_CONFIGURED' ? 'Supabase config.' : 'Demo local' }}</span>
            </div>
            @if (store.cloud||store.settings().creatorPasscode?.trim()) {
              <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="store.lockCreator()">
                Bloquear
              </button>
            }
          </div>
        </aside>

        <!-- Contenido principal -->
        <div class="panel-main">
          <header class="panel-topbar">
            <a routerLink="/" class="mob-brand">
              <app-sunflower-mark [size]="30" [spin]="false" [bloom]="false" />
              <span>{{ store.settings().appName }}</span>
            </a>
            <a routerLink="/panel/crear" class="luma-btn luma-btn--sun luma-btn--sm">
              + Crear plan
            </a>
          </header>

          @if (store.persistenceMode() === 'LOCAL_DEMO') {
            <div class="demo-banner" role="status">
              <span class="demo-dot" aria-hidden="true"></span>
              <span>
                <strong>Modo demo local:</strong> los cambios y enlaces funcionan en este navegador.
                <a routerLink="/panel/configuracion">Configurar Supabase</a> para compartir entre teléfonos.
              </span>
            </div>
          }

          @if(store.cloud){<div class="demo-banner">Supabase · Recarga para ver respuestas recientes. <button type="button" (click)="store.lockCreator()">Salir</button></div>}
          <div class="panel-content">
            <router-outlet />
          </div>
        </div>

        <!-- Barra inferior (móvil) -->
        <nav class="mob-tabs" aria-label="Navegación móvil">
          @for (item of mobileItems; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{ exact: item.exact }"
              class="mob-tab"
            >
              <span class="mob-tab-ico" aria-hidden="true">{{ item.icon }}</span>
              <span class="mob-tab-lbl">{{ item.short }}</span>
            </a>
          }
        </nav>
      </div>
    }
  `,
  styles: `
    .lock-screen {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: radial-gradient(circle at 50% 25%, rgba(255, 212, 59, 0.36), transparent 55%), #FFFDF3;
    }

    .lock-card {
      width: 100%;
      max-width: 390px;
      padding: 2rem 1.6rem;
      border-radius: 28px;
      background: #fff;
      border: 1px solid var(--luma-line);
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 0.9rem;

      h1 { font-size: 1.5rem; color: var(--luma-forest); }
      p { color: var(--luma-muted); font-size: 0.9rem; }
    }

    .lock-err {
      color: var(--luma-danger) !important;
      font-weight: 700;
    }

    .panel-layout {
      min-height: 100dvh;
      display: grid;
      grid-template-columns: 1fr;
      background:
        radial-gradient(circle at 92% 4%, rgba(255, 212, 59, 0.16), transparent 36%),
        radial-gradient(circle at 4% 90%, rgba(37, 213, 196, 0.1), transparent 34%),
        var(--luma-ivory);
    }

    @media (min-width: 900px) {
      .panel-layout {
        grid-template-columns: 248px minmax(0, 1fr);
      }
    }

    .panel-side {
      display: none;
    }

    @media (min-width: 900px) {
      .panel-side {
        position: sticky;
        top: 0;
        height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: 1.4rem 1rem;
        border-right: 1px solid var(--luma-line);
        background: rgba(255, 253, 243, 0.88);
        backdrop-filter: blur(10px);
      }
    }

    .side-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      font-family: var(--font-display);
      font-size: 1.3rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: var(--luma-forest);
      padding: 0.3rem 0.5rem 1.4rem;
    }

    .side-nav {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      flex: 1;
    }

    .side-link {
      display: flex;
      align-items: center;
      gap: 0.72rem;
      padding: 0.72rem 0.9rem;
      border-radius: 14px;
      font-weight: 600;
      font-size: 0.93rem;
      color: var(--luma-muted);
      transition: background-color 0.2s ease, color 0.2s ease, transform 0.2s ease;

      &:hover {
        background: rgba(19, 61, 50, 0.06);
        color: var(--luma-forest);
      }

      &.is-active {
        background: var(--luma-forest);
        color: var(--luma-ivory);
        font-weight: 700;
      }
    }

    .nav-ico {
      font-size: 1rem;
      width: 22px;
      text-align: center;
    }

    .side-footer {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      padding-top: 1rem;
      border-top: 1px solid var(--luma-line);
    }

    .mode-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.45rem 0.75rem;
      border-radius: 999px;
      background: #FFF2BE;
      color: #6B4E00;
      font-size: 0.76rem;
      font-weight: 700;
    }

    .mode-badge--remote {
      background: #DFF8F5;
      color: #0B5D56;
    }

    .mode-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
    }

    .panel-main {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .panel-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: calc(var(--safe-top) + 0.85rem) 1rem 0.75rem;
      border-bottom: 1px solid var(--luma-line);
      background: rgba(255, 253, 243, 0.9);
      backdrop-filter: blur(8px);
      position: sticky;
      top: 0;
      z-index: 20;
    }

    @media (min-width: 900px) {
      .panel-topbar {
        display: none;
      }
    }

    .mob-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 1.1rem;
      color: var(--luma-forest);
    }

    .demo-banner {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.58rem 1.25rem;
      font-size: 0.78rem;
      background: #FFF4C2;
      color: #543D00;
      border-bottom: 1px solid rgba(107, 78, 0, 0.14);

      a {
        font-weight: 800;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }

    .demo-dot {
      flex-shrink: 0;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #D98A00;
    }

    .panel-content {
      width: 100%;
      max-width: 1080px;
      margin: 0 auto;
      padding: 1.25rem 1rem calc(var(--safe-bottom) + 5.5rem);
    }

    @media (min-width: 900px) {
      .panel-content {
        padding: 2rem 2.2rem 3rem;
      }
    }

    /* Barra inferior móvil */
    .mob-tabs {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 30;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      padding: 0.4rem 0.35rem calc(var(--safe-bottom) + 0.45rem);
      background: rgba(255, 253, 243, 0.94);
      border-top: 1px solid var(--luma-line);
      backdrop-filter: blur(12px);
    }

    @media (min-width: 900px) {
      .mob-tabs {
        display: none;
      }
    }

    .mob-tab {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.18rem;
      padding: 0.38rem 0.2rem;
      border-radius: 12px;
      color: var(--luma-muted);
      font-weight: 600;

      &.is-active {
        color: var(--luma-forest);
        background: rgba(255, 212, 59, 0.28);
        font-weight: 800;
      }
    }

    .mob-tab-ico { font-size: 1.05rem; line-height: 1; }
    .mob-tab-lbl { font-size: 0.66rem; }
  `,
})
export class PanelShellComponent {
  readonly store = inject(LumaStoreService);
  passcodeInput = '';
  readonly lockError = signal('');

  readonly navItems = [
    { path: '/panel', label: 'Inicio', icon: '☀', exact: true },
    { path: '/panel/crear', label: 'Crear plan', icon: '✦', exact: false },
    { path: '/panel/invitaciones', label: 'Invitaciones', icon: '◫', exact: false },
    { path: '/panel/calendario', label: 'Calendario', icon: '◷', exact: false },
    { path: '/panel/momentos', label: 'Momentos', icon: '◈', exact: false },
    { path: '/panel/personalizacion', label: 'Personalización', icon: '◐', exact: false },
    { path: '/panel/configuracion', label: 'Configuración', icon: '⚙', exact: false },
  ];

  readonly mobileItems = [
    { path: '/panel', short: 'Inicio', icon: '☀', exact: true },
    { path: '/panel/invitaciones', short: 'Planes', icon: '◫', exact: false },
    { path: '/panel/crear', short: 'Crear', icon: '✦', exact: false },
    { path: '/panel/calendario', short: 'Fecha', icon: '◷', exact: false },
    { path: '/panel/configuracion', short: 'Más', icon: '⚙', exact: false },
  ];

  tryUnlock(): void {
    const ok = this.store.unlockCreator(this.passcodeInput);
    if (!ok) {
      this.lockError.set('Clave incorrecta.');
    } else {
      this.lockError.set('');
      this.passcodeInput = '';
    }
  }
}
