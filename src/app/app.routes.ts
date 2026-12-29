import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home-page.component').then((m) => m.HomePageComponent),
  },
  {
    path: 'i/:token',
    loadComponent: () =>
      import('./features/invite/invite-page.component').then((m) => m.InvitePageComponent),
  },
  {
    path: 'panel',
    loadComponent: () =>
      import('./features/panel/panel-shell.component').then((m) => m.PanelShellComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/panel/panel-home.component').then((m) => m.PanelHomeComponent),
      },
      {
        path: 'crear',
        loadComponent: () =>
          import('./features/panel/invitation-editor.component').then(
            (m) => m.InvitationEditorComponent
          ),
      },
      {
        path: 'editar/:id',
        loadComponent: () =>
          import('./features/panel/invitation-editor.component').then(
            (m) => m.InvitationEditorComponent
          ),
      },
      {
        path: 'invitaciones',
        loadComponent: () =>
          import('./features/panel/invitations-list.component').then(
            (m) => m.InvitationsListComponent
          ),
      },
      {
        path: 'calendario',
        loadComponent: () =>
          import('./features/panel/calendar-page.component').then((m) => m.CalendarPageComponent),
      },
      {
        path: 'momentos',
        loadComponent: () =>
          import('./features/panel/moments-page.component').then((m) => m.MomentsPageComponent),
      },
      {
        path: 'personalizacion',
        loadComponent: () =>
          import('./features/panel/personalization-page.component').then(
            (m) => m.PersonalizationPageComponent
          ),
      },
      {
        path: 'configuracion',
        loadComponent: () =>
          import('./features/panel/settings-page.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
