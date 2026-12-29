import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LumaStoreService } from './core/services/luma-store.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if(store.cloud && panel && !store.authorized()){
      <form class="login" (submit)="$event.preventDefault();login(key.value)">
        <h1>LUMA · Panel privado</h1>
        <input class="luma-input" #key type="password" autocomplete="current-password" placeholder="Clave privada del creador" required>
        <button class="luma-btn luma-btn--sun">Entrar</button>
        <p role="alert">{{error()}}</p>
      </form>
    }@else{
    @if(store.cloud && (store.pending() || store.lastSaveError())){
      <div class="sync" role="alert">{{store.lastSaveError() ? 'Sin guardar · '+store.lastSaveError() : 'Guardando en Supabase…'}}</div>
    }
    <router-outlet />
    }
    @if (store.toast(); as toast) {
      <div
        class="luma-toast"
        [class.luma-toast--error]="toast.tone === 'error'"
        [class.luma-toast--info]="toast.tone === 'info'"
        role="status"
        aria-live="polite"
      >
        <span>{{ toast.text }}</span>
        <button type="button" (click)="store.dismissToast()" aria-label="Cerrar aviso">✕</button>
      </div>
    }
  `,
  styles: `
    .login{max-width:26rem;margin:15vh auto;padding:2rem;display:grid;gap:1rem}
    .sync{position:sticky;top:0;z-index:200;background:#75251a;color:white;padding:.8rem;text-align:center}
    .luma-toast {
      position: fixed;
      left: 50%;
      bottom: calc(var(--safe-bottom) + 5rem);
      transform: translateX(-50%);
      z-index: 90;
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1.15rem;
      border-radius: 999px;
      background: #133D32;
      color: #FFFDF3;
      font-size: 0.88rem;
      font-weight: 700;
      box-shadow: 0 18px 40px rgba(11, 33, 27, 0.34);
      max-width: calc(100vw - 2rem);
      animation: lumaFadeRise 0.28s var(--ease-spring);

      button {
        color: #FFD43B;
        font-size: 0.88rem;
        padding: 0;
      }
    }

    @media (min-width: 900px) {
      .login{max-width:26rem;margin:15vh auto;padding:2rem;display:grid;gap:1rem}
    .sync{position:sticky;top:0;z-index:200;background:#75251a;color:white;padding:.8rem;text-align:center}
    .luma-toast {
        bottom: 1.5rem;
      }
    }

    .luma-toast--error {
      background: #9E2A22;
    }

    .luma-toast--info {
      background: #202621;
    }
  `,
})
export class App {
  panel=location.pathname.startsWith('/panel')
  error=signal('')
  async login(key:string){try{await this.store.login(key)}catch{this.error.set('Revisa la clave y la configuración del servidor.')}}
  readonly store = inject(LumaStoreService);
}
