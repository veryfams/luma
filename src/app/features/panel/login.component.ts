import { Component, inject, signal } from '@angular/core';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-login',
  imports: [SunflowerMarkComponent],
  template: `
    <main class="lock-screen">
      <form class="lock-card" (submit)="$event.preventDefault(); enter(password)">
        <app-sunflower-mark [size]="96" [bloom]="true" />
        <h1>Panel privado · LUMA</h1>
        @if (store.access() === 'CHECKING') {
          <p role="status">Abriendo tu panel…</p>
        } @else if (store.access() === 'OFFLINE') {
          <p class="lock-err" role="alert">{{ store.accessError() }}</p>
          <button type="button" class="luma-btn luma-btn--primary" (click)="store.resume()">
            Reintentar
          </button>
        } @else {
          <p>
            {{
              store.expired()
                ? 'Tu sesión terminó. Entra de nuevo para continuar sin perder tus cambios.'
                : 'Escribe tu contraseña. La sesión durará 30 días en este dispositivo.'
            }}
          </p>
        }
        <input type="text" name="username" value="LUMA" autocomplete="username" hidden />
        <input
          #password
          [hidden]="store.access() !== 'LOGIN'"
          [type]="visible() ? 'text' : 'password'"
          class="luma-input"
          name="password"
          autocomplete="current-password"
          autocapitalize="none"
          spellcheck="false"
          aria-label="Contraseña"
          placeholder="Contraseña"
          required
        />
        @if (store.access() === 'LOGIN') {
          <label class="show">
            <input type="checkbox" (change)="visible.set(!visible())" /> Mostrar contraseña
          </label>
          @if (error()) {
            <p class="lock-err" role="alert">{{ error() }}</p>
          }
          <button class="luma-btn luma-btn--primary" [disabled]="busy()">
            {{ busy() ? 'Entrando…' : 'Entrar' }}
          </button>
        }
      </form>
    </main>
  `,
  styles: `
    .lock-screen {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: radial-gradient(circle at 50% 25%, rgba(255, 212, 59, 0.36), transparent 55%), #fffdf3;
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
      p, .show { color: var(--luma-muted); font-size: 0.9rem; }
    }
    [hidden] { display: none; }
    .lock-card .lock-err { color: var(--luma-danger); font-weight: 700; }
  `,
})
export class LoginComponent {
  readonly store = inject(LumaStoreService);
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  async enter(input: HTMLInputElement): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.store.login(input.value);
      input.value = '';
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
