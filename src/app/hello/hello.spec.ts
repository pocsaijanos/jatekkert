import { TestBed } from '@angular/core/testing';
import { Hello } from './hello';

describe('Hello', () => {
  it('megjeleníti a címet és a futási módot', async () => {
    const fixture = TestBed.createComponent(Hello);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Játékkert');
    expect(el.querySelector('.status')?.textContent).toContain('Böngészőben fut');
  });
});
