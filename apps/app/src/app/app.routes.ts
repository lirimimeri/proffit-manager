import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Route, Router } from '@angular/router';
import { ToastService } from '@pm/ui';
import { AuthStore } from './data/auth.store';
import { MenuStore } from './data/menu.store';
import { SessionStore } from './data/session.store';
import { Shell } from './shell/shell';

/** Everything inside the shell needs a session; without one, go to the login page and come back afterwards. */
const signedIn: CanMatchFn = async () => {
  const router = inject(Router);
  if (await inject(AuthStore).restore()) return true;
  const url = router.currentNavigation()?.extractedUrl.toString();
  return router.createUrlTree(['/login'], { queryParams: url && url !== '/' ? { returnUrl: url } : {} });
};

const signedOut: CanMatchFn = async () => !(await inject(AuthStore).restore()) || inject(Router).parseUrl('/');

/** Staff only see their checklist and inventory; everything else sends them to the checklist. */
const managersOnly: CanMatchFn = () => !inject(SessionStore).isEmployee() || inject(Router).parseUrl('/tasks');

/** Manager screens read the menu synchronously, so it is loaded before they activate. */
const menuLoaded: CanActivateFn = async () => {
  try {
    await inject(MenuStore).load();
    return true;
  } catch {
    inject(ToastService).show('Menuja nuk u ngarkua. Kontrollo lidhjen dhe provo përsëri.');
    return false;
  }
};

const home: CanMatchFn = () => inject(Router).parseUrl(inject(SessionStore).isEmployee() ? '/tasks' : '/overview');

const placeholder = (title: string): Route['data'] => ({ title });

export const appRoutes: Route[] = [
  { path: 'login', title: 'Hyr · proffitmanager', canMatch: [signedOut], loadComponent: () => import('./features/login/login-page') },
  {
    path: '',
    component: Shell,
    canMatch: [signedIn],
    children: [
      { path: '', pathMatch: 'full', canMatch: [home], children: [] },
      { path: 'tasks', title: 'Detyrat ditore · proffitmanager', loadComponent: () => import('./features/tasks/tasks-page') },
      {
        path: 'inventory',
        title: 'Inventari · proffitmanager',
        data: placeholder('Inventari'),
        loadComponent: () => import('./features/placeholder/placeholder-page'),
      },
      {
        path: '',
        canMatch: [managersOnly],
        canActivate: [menuLoaded],
        children: [
          { path: 'overview', title: 'Përmbledhje · proffitmanager', loadComponent: () => import('./features/overview/overview-page') },
          { path: 'impact', title: 'Përfitueshmëria · proffitmanager', loadComponent: () => import('./features/impact/impact-page') },
          { path: 'suppliers', title: 'Furnitorët · proffitmanager', loadComponent: () => import('./features/suppliers/suppliers-page') },
          { path: 'expenses', title: 'Shpenzimet · proffitmanager', loadComponent: () => import('./features/expenses/expenses-page') },
          { path: 'menus', title: 'Menutë & Përbërësit · proffitmanager', loadComponent: () => import('./features/menus/menus-page') },
          { path: 'sales', title: 'Shitjet ditore · proffitmanager', loadComponent: () => import('./features/sales/sales-page') },
          { path: 'deliveries', title: 'Dorëzimet & Blerjet · proffitmanager', loadComponent: () => import('./features/deliveries/deliveries-page') },
          { path: 'reports', title: 'Raportet · proffitmanager', data: placeholder('Raportet'), loadComponent: () => import('./features/placeholder/placeholder-page') },
          { path: 'settings', title: 'Cilësimet · proffitmanager', data: placeholder('Cilësimet'), loadComponent: () => import('./features/placeholder/placeholder-page') },
        ],
      },
      { path: '**', redirectTo: '' },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
