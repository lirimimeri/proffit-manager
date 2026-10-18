import { inject } from '@angular/core';
import { CanMatchFn, Route, Router } from '@angular/router';
import { SessionStore } from './data/session.store';
import { Shell } from './shell/shell';

/** Staff only see their checklist and inventory; everything else sends them to the checklist. */
const managersOnly: CanMatchFn = () => !inject(SessionStore).isEmployee() || inject(Router).parseUrl('/tasks');

const home: CanMatchFn = () => inject(Router).parseUrl(inject(SessionStore).isEmployee() ? '/tasks' : '/overview');

const placeholder = (title: string): Route['data'] => ({ title });

export const appRoutes: Route[] = [
  {
    path: '',
    component: Shell,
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
];
