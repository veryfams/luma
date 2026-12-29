import { Component, inject } from '@angular/core';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-login',
  imports: [SunflowerMarkComponent],
  template: `
    <main class="lock-screen">
      <section class="lock-card">
        <app-sunflower-mark [size]="96" [bloom]="true" />
        <h1>Panel privado · LUMA</h1>
        @if (store.access() === 'CHECKING') {
          <p role="status">Abriendo tu panel…</p>
        } @else {
          @if (store.accessError()) {
            <p class="lock-err" role="alert">{{ store.accessError() }}</p>
          }
          @if (store.activationLink()) {
            <button type="button" class="luma-btn luma-btn--primary" (click)="store.activate()">
              Reintentar
            </button>
          } @else {
            @if (store.access() === 'LOCKED') {
              <p>
                {{
                  store.expired()
                    ? 'Este dispositivo ya no está autorizado. Tus cambios siguen aquí: abre un enlace de activación en otra pestaña y vuelve.'
                    : 'Este dispositivo no está autorizado. Si ya usas LUMA en otro, abre allí Configuración y elige Autorizar otro dispositivo.'
                }}
              </p>
              <p>¿Es el primero o perdiste el acceso? En la carpeta de LUMA de tu computadora ejecuta <code>npm run activar</code></p>
            }
            <button type="button" class="luma-btn luma-btn--primary" (click)="store.resume()">
              Comprobar de nuevo
            </button>
          }
        }
      </section>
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
      p { color: var(--luma-muted); font-size: 0.9rem; }
    }
    .lock-card .lock-err { color: var(--luma-danger); font-weight: 700; }
  `,
})
export class LoginComponent {
  readonly store = inject(LumaStoreService);
}
