import { Component, computed, inject, resource } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { CinemaExperienceComponent } from './cinema-experience.component';
import { SunflowerExperienceComponent } from './sunflower-experience.component';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-invite-page',
  standalone: true,
  imports: [CinemaExperienceComponent, SunflowerExperienceComponent, SunflowerMarkComponent],
  template: `
    @if (guest.isLoading() || portable.isLoading()){<main class="inv-unavailable">Abriendo invitación…</main>}@else if (lookup().state === 'VALID' && lookup().invitation; as inv) {
      @if (inv.templateId === 'SUNFLOWER' || inv.templateId === 'OUTDOOR') {
        <app-sunflower-experience [invitation]="inv" />
      } @else {
        <app-cinema-experience [invitation]="inv" />
      }
    } @else {
      <main class="inv-unavailable">
        <div class="inv-unavailable-card">
          <app-sunflower-mark [size]="110" [spin]="false" />
          <h1>
            @switch (lookup().state) {
              @case ('REVOKED') { Este enlace fue revocado }
              @case ('EXPIRED') { Esta invitación expiró }
              @case ('DISABLED') { Invitación pausada temporalmente }
              @default { Invitación no encontrada }
            }
          </h1>
          <p>
            @switch (lookup().state) {
              @case ('REVOKED') { La persona que la creó desactivó este enlace privado. }
              @case ('EXPIRED') { El enlace cumplió su fecha límite. Pide uno nuevo si quieres ver el plan. }
              @case ('DISABLED') { Está en pausa por un momento. Vuelve a intentarlo más tarde. }
              @default { El enlace llegó incompleto. Pide que te lo envíen otra vez y ábrelo directamente desde el mensaje. }
            }
          </p>
        </div>
      </main>
    }
  `,
  styles: `
    .inv-unavailable {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 2rem 1.25rem;
      background:
        radial-gradient(circle at 50% 25%, rgba(255, 212, 59, 0.35), transparent 55%),
        #FFFDF3;
    }
    .inv-unavailable-card {
      max-width: 420px;
      padding: 2.2rem 1.6rem;
      border-radius: 28px;
      background: #fff;
      border: 1px solid var(--luma-line);
      box-shadow: var(--shadow-card);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.9rem;

      h1 {
        font-size: 1.7rem;
        color: var(--luma-forest);
      }

      p {
        color: var(--luma-muted);
        font-size: 0.95rem;
      }
    }
  `,
})
export class InvitePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(LumaStoreService);

  private readonly token = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('token') ?? '')),
    { initialValue: '' }
  );

  private readonly code = toSignal(this.route.fragment, { initialValue: null });
  readonly portable = resource({
    params: () => (!this.store.cloud && this.code() ? { code: this.code()!, token: this.token() } : undefined),
    loader: ({ params }) => this.store.openPortable(params.code, params.token),
  });
  readonly guest=resource({params:()=>this.store.cloud?this.token():undefined,loader:({params})=>this.store.openGuest(params)})
  readonly lookup = computed(() => {
    if (!this.store.cloud && this.code()) {
      const plan = this.portable.hasValue() ? this.portable.value() : undefined;
      const expired = !!plan?.link.expiresAt && Date.parse(plan.link.expiresAt) < Date.now();
      return { state: !plan ? 'NOT_FOUND' : expired ? 'EXPIRED' : 'VALID', invitation: plan };
    }
    if(!this.store.cloud)return this.store.getInvitationByToken(this.token())
    const invitation=this.guest.hasValue()?this.guest.value():undefined
    return {state:invitation?'VALID':'NOT_FOUND',invitation}
  });
}
