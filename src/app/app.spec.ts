import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { LumaStoreService } from './core/services/luma-store.service';
import { generateTheme, palette, luminance } from './core/services/theme';
describe('LUMA local', () => {
  beforeEach(() => localStorage.clear());
  it('monta el enrutador', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
  });
  it('persiste plan, respuesta única y revocación', async () => {
    const s = new LumaStoreService(),
      inv = s.invitations()[0];
    s.saveInvitation({ ...inv, title: 'Ensayo' });
    const guest = new LumaStoreService();
    const data = {
      invitationId: inv.id,
      token: inv.link.token,
      choice: 'ACCEPT' as const,
      idempotencyKey: 'retry',
    };
    expect((await guest.submitResponse({ ...data, token: 'otro' })).ok).toBe(false);
    expect((await guest.submitResponse(data)).ok).toBe(true);
    expect((await guest.submitResponse(data)).duplicate).toBe(true);
    const creator = new LumaStoreService();
    expect(creator.sortedInvitations().find((i) => i.id === inv.id)).toMatchObject({
      title: 'Ensayo',
      status: 'CONFIRMED',
    });
    expect(creator.recentResponses().length).toBe(1);
    creator.revokeLink(inv.id);
    expect(new LumaStoreService().getInvitationByToken(data.token).state).toBe('REVOKED');
  });
  it('cuantiza píxeles, ignora transparencia y adapta perfiles', async () => {
    expect(palette(new Uint8ClampedArray([1, 2, 3, 0, 220, 10, 30, 255]))[0]).toEqual([
      220, 10, 30,
    ]);
    const plan = new LumaStoreService().invitations()[0];
    const a = await generateTheme(plan);
    const b = await generateTheme({
      ...plan,
      title: 'Otro',
      theme: { ...plan.theme, profile: 'Drama' },
    });
    expect(a.backgroundColor).not.toEqual(b.backgroundColor);
    const lum = (s: string) =>
      luminance(
        s
          .slice(1)
          .match(/../g)!
          .map((x) => parseInt(x, 16)),
      );
    expect((lum(a.primaryColor) + 0.05) / (lum(a.backgroundColor) + 0.05)).toBeGreaterThan(4.5);
  });
});
