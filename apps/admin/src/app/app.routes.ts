import { inject } from '@angular/core';
import { CanMatchFn, Route, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './core/auth.service';
import { Shell } from './shell/shell';

/** The admin app needs a superadmin session; anyone else goes to the login page. */
const superadmin: CanMatchFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const url = router.currentNavigation()?.extractedUrl.toString();
  return auth
    .restore()
    .pipe(
      map(
        (ok) =>
          (ok && auth.isSuperadmin()) ||
          router.createUrlTree(['/login'], { queryParams: url && url !== '/' ? { returnUrl: url } : {} }),
      ),
    );
};

const signedOut: CanMatchFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth.restore().pipe(map((ok) => !(ok && auth.isSuperadmin()) || router.parseUrl('/')));
};

export const appRoutes: Route[] = [
  { path: 'login', title: 'Hyr · Admin', canMatch: [signedOut], loadComponent: () => import('./features/login/login-page') },
  {
    path: '',
    component: Shell,
    canMatch: [superadmin],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'organizations' },
      {
        path: 'organizations',
        title: 'Organizatat · Admin',
        loadComponent: () => import('./features/organizations/organizations-page'),
      },
      {
        path: 'organizations/:id',
        title: 'Organizata · Admin',
        loadComponent: () => import('./features/organization/organization-page'),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
