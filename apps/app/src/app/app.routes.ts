import { inject } from '@angular/core';
import { CanMatchFn, Route, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './core/auth.service';
import { whenDataLoaded, withData } from './core/route-data';
import { SessionService } from './core/session.service';
import { PurchasingService } from './features/deliveries/purchasing.service';
import { AlertsService } from './features/overview/alerts.service';
import { MenuService } from './features/menus/menu.service';
import { SuppliersService } from './features/suppliers/suppliers.service';
import { Shell } from './shell/shell';

/** Everything inside the shell needs a session; without one, go to the login page and come back afterwards. */
const signedIn: CanMatchFn = () => {
  const router = inject(Router);
  const url = router.currentNavigation()?.extractedUrl.toString();
  return inject(AuthService)
    .restore()
    .pipe(map((ok) => ok || router.createUrlTree(['/login'], { queryParams: url && url !== '/' ? { returnUrl: url } : {} })));
};

const signedOut: CanMatchFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .restore()
    .pipe(map((ok) => !ok || router.parseUrl('/')));
};

/** Staff only see their checklist and inventory; everything else sends them to the checklist. */
const managersOnly: CanMatchFn = () => !inject(SessionService).isEmployee() || inject(Router).parseUrl('/tasks');

const home: CanMatchFn = () => inject(Router).parseUrl(inject(SessionService).isEmployee() ? '/tasks' : '/overview');

const placeholder = (title: string): Route['data'] => ({ title });

export const appRoutes: Route[] = [
  { path: 'login', title: 'Hyr · proffitmanager', canMatch: [signedOut], loadComponent: () => import('./features/login/login-page') },
  {
    path: '',
    component: Shell,
    canMatch: [signedIn],
    // Read by the shell's notifications and the overview; not awaited here, so staff screens never wait on it.
    providers: [AlertsService],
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
        children: [
          {
            path: 'overview',
            title: 'Përmbledhje · proffitmanager',
            providers: [MenuService],
            canActivate: [whenDataLoaded(MenuService, AlertsService)],
            loadComponent: () => import('./features/overview/overview-page'),
          },
          { path: 'impact', title: 'Përfitueshmëria · proffitmanager', ...withData(MenuService), loadComponent: () => import('./features/impact/impact-page') },
          { path: 'suppliers', title: 'Furnitorët · proffitmanager', ...withData(SuppliersService, PurchasingService), loadComponent: () => import('./features/suppliers/suppliers-page') },
          { path: 'expenses', title: 'Shpenzimet · proffitmanager', loadComponent: () => import('./features/expenses/expenses-page') },
          { path: 'menus', title: 'Menutë & Përbërësit · proffitmanager', ...withData(MenuService, SuppliersService), loadComponent: () => import('./features/menus/menus-page') },
          { path: 'sales', title: 'Shitjet ditore · proffitmanager', ...withData(MenuService, SuppliersService, PurchasingService), loadComponent: () => import('./features/sales/sales-page') },
          { path: 'deliveries', title: 'Dorëzimet & Blerjet · proffitmanager', ...withData(SuppliersService, PurchasingService), loadComponent: () => import('./features/deliveries/deliveries-page') },
          { path: 'reports', title: 'Raportet · proffitmanager', data: placeholder('Raportet'), loadComponent: () => import('./features/placeholder/placeholder-page') },
          { path: 'settings', title: 'Cilësimet · proffitmanager', data: placeholder('Cilësimet'), loadComponent: () => import('./features/placeholder/placeholder-page') },
        ],
      },
      { path: '**', redirectTo: '' },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
