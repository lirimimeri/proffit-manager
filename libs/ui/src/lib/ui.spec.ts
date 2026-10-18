import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EurIntPipe, EurPipe, PctPipe, SignedPctPipe } from './pipes/format.pipes';
import { Meter } from './components/meter';
import { StatTile } from './components/stat-tile';

describe('format pipes', () => {
  it('format money and percentages with the shared number locale', () => {
    expect(new EurPipe().transform(1234.5)).toBe('1.234,50 €');
    expect(new EurIntPipe().transform(18420)).toBe('18.420 €');
    expect(new PctPipe().transform(0.735)).toBe('73,5 %');
    expect(new SignedPctPipe().transform(-8.3)).toBe('-8,3 %');
  });
});

@Component({
  imports: [StatTile, Meter],
  template: `
    <pm-stat-tile label="Kosto e ushqimit" value="30,2 %" delta="+0,6 pp" deltaTone="warn" [spark]="[1, 2, 3]" />
    <pm-meter [value]="1.4" [marker]="0.5" />
  `,
})
class Host {}

describe('components', () => {
  it('renders a stat tile with its delta and sparkline', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const tile: HTMLElement = fixture.nativeElement.querySelector('pm-stat-tile');
    expect(tile.textContent).toContain('Kosto e ushqimit');
    expect(tile.querySelector('.delta')?.textContent).toBe('+0,6 pp');
    expect(tile.querySelector('pm-sparkline path')).not.toBeNull();
  });

  it('clamps meter values to the track', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const fills = fixture.nativeElement.querySelectorAll('pm-meter .fill') as NodeListOf<HTMLElement>;
    const marker = fixture.nativeElement.querySelector('pm-meter .marker') as HTMLElement;
    expect(fills[fills.length - 1].style.width).toBe('100%');
    expect(marker.style.left).toBe('50%');
  });
});
