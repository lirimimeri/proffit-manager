import { registerLocaleData } from '@angular/common';
import localeSq from '@angular/common/locales/sq';
import { ApplicationConfig, DEFAULT_CURRENCY_CODE, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { CURRENCY } from '@pm/models';
import { appRoutes } from './app.routes';

// Text and dates are Albanian. Numbers and money use the shared pipes from
// @pm/ui, which follow NUMBER_LOCALE (German style: 12.345,50 €).
registerLocaleData(localeSq);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    { provide: LOCALE_ID, useValue: 'sq' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: CURRENCY },
  ],
};
