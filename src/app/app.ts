import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { LumaStoreService } from './core/services/luma-store.service';
import { LoginComponent } from './features/panel/login.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, LoginComponent],
  template: `
    @if(panel && store.access() !== 'OPEN'){<app-login />}
    @if(!panel || store.access() === 'OPEN' || store.expired()){
    <div [hidden]="panel && store.access() !== 'OPEN'">
    @if(store.cloud && (store.pending() || store.lastSaveError())){
      <div class="sync" role="alert">{{store.lastSaveError() ? 'Sin guardar · '+store.lastSaveError() : 'Guardando en Supabase…'}}</div>
    }
    <router-outlet />
    </div>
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
    [hidden]{display:none}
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
  readonly store = inject(LumaStoreService);
  constructor(){
    if(!this.store.cloud||!this.panel)return
    this.store.takeActivationLink()
    // Enlace pegado con LUMA ya abierta: el enrutador es quien escribe la dirección.
    const router=inject(Router)
    router.events.subscribe(e=>{
      if(!(e instanceof NavigationEnd)||!e.urlAfterRedirects.includes('#activar='))return
      this.store.takeActivationLink()
      if(this.store.access()!=='OPEN')this.store.resume()
      router.navigateByUrl(e.urlAfterRedirects.split('#')[0],{replaceUrl:true})
    })
    // Una carga anticipada del navegador no debe gastar el enlace.
    if((document as {prerendering?:boolean}).prerendering)
      document.addEventListener('prerenderingchange',()=>this.store.resume(),{once:true})
    else this.store.resume()
  }
}
