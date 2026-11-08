import { Injectable, computed, inject } from '@angular/core';
import { Alert, eurSigned, recipeCost } from '@pm/models';
import { TasksService } from './tasks.service';
import { MENU_ITEMS, NOW_HHMM, OIL_PRICE_NEW, OIL_PRICE_OLD } from './seed';

// Mock until alerts move to the API, which will raise them server-side. The oil impact depends only on
// recipe costs and sales, never on selling prices, so the fixture menu gives the same figures as the live one.
const OIL_AFFECTED = MENU_ITEMS.filter((i) => i.oilLitres > 0);
const OIL_MONTHLY_IMPACT = OIL_AFFECTED.reduce(
  (a, i) => a - (recipeCost(i, OIL_PRICE_NEW) - recipeCost(i, OIL_PRICE_OLD)) * i.soldPerMonth,
  0,
);

/** Only significant changes: price moves ≥ 10 %, stock below minimum, unfinished critical tasks. */
@Injectable({ providedIn: 'root' })
export class AlertsService {
  private readonly tasks = inject(TasksService);

  readonly all = computed<Alert[]>(() => {
    const out: Alert[] = [];
    for (const i of [...this.tasks.issues()].reverse()) {
      out.push({
        severity: 'crit', category: 'Raportuar nga stafi', title: i.type + ': ' + i.taskTitle,
        body: (i.note || 'Pa detaje.') + ' Raportuar nga ' + i.by + ' në ' + i.at + '.',
        impact: 'Gatishmëria e kuzhinës', actionLabel: 'Hap listën', time: 'Sot ' + i.at, link: { path: '/tasks' },
      });
    }
    const affected = OIL_AFFECTED;
    const monthly = OIL_MONTHLY_IMPACT;
    out.push({
      severity: 'warn', category: 'Çmim furnitori', title: `Vaji i ullirit +15,0% · ${affected.length} artikuj të prekur`,
      body: 'Premio rriti çmimin e vajit të ullirit ekstra të virgjër nga 8,00 € në 9,20 €/L. Marzhi bruto bie në çdo pjatë që e përdor.',
      impact: eurSigned(monthly) + '/muaj (vlerës.)', actionLabel: 'Shiko ndikimin', time: 'Dje 16:40', link: { path: '/impact' },
    });
    out.push({
      severity: 'crit', category: 'Stoku', title: 'Gjoksi i pulës nën minimum',
      body: '6 kg në stok, minimumi 15 kg. Mjafton për rreth dy ditë tas me pulë me shitjet aktuale. Dorëzimi i radhës nga Savory Meat është të enjten.',
      impact: '820 tasa/muaj', actionLabel: 'Riporosit', time: 'Sot 06:00', link: { path: '/suppliers', query: { s: 'savory' } },
    });
    const left = this.tasks.left();
    const overdue = this.tasks.overdueCount();
    if (left > 0) {
      out.push({
        severity: overdue ? 'crit' : 'warn', category: 'Lista e hapjes', title: `${left} detyra hapjeje të papërfunduara`,
        body: overdue
          ? `${overdue} me vonesë, përfshirë regjistrin e temperaturave të frigoriferit dhe ngrirësit. Dyert hapen në 09:30.`
          : 'Asgjë me vonesë ende. Dyert hapen në 09:30.',
        impact: `${this.tasks.doneCount()} nga ${this.tasks.total()} kryer`, actionLabel: 'Shiko detyrat', time: 'Sot ' + NOW_HHMM, link: { path: '/tasks' },
      });
    }
    out.push({
      severity: 'warn', category: 'Skadimi', title: 'Djathi feta skadon për 2 ditë',
      body: '3,2 kg nga dorëzimi i 6 tetorit. Përdoret në sallatën mesdhetare, rreth 9 kg në javë.',
      impact: '31 € në rrezik', actionLabel: 'Shiko stokun', time: 'Sot 06:00', pendingMessage: 'Inventari nuk përfshihet në këtë fazë.',
    });
    return out;
  });

  /** Menu items hit by the olive-oil price rise (the impact screen's nav badge). */
  readonly priceImpactCount = OIL_AFFECTED.length;

  readonly critCount = computed(() => this.all().filter((a) => a.severity === 'crit').length);
}
