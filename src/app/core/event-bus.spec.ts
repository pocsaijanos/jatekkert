import { EventBus } from './event-bus';

type Events = { 'a.hit': { n: number }; 'b.done': void };

describe('EventBus', () => {
  it('a feliratkozó megkapja a típusos payloadot', () => {
    const bus = new EventBus<Events>();
    const got: number[] = [];
    bus.on('a.hit', (e) => got.push(e.n));
    bus.emit('a.hit', { n: 1 });
    bus.emit('a.hit', { n: 2 });
    expect(got).toEqual([1, 2]);
  });

  it('a visszaadott függvénnyel le lehet iratkozni', () => {
    const bus = new EventBus<Events>();
    const spy = vi.fn();
    const off = bus.on('b.done', spy);
    off();
    bus.emit('b.done', undefined);
    expect(spy).not.toHaveBeenCalled();
  });

  it('a handlerben történő leiratkozás nem zavarja a többi handlert', () => {
    const bus = new EventBus<Events>();
    const calls: string[] = [];
    const off1 = bus.on('b.done', () => {
      calls.push('1');
      off1();
    });
    bus.on('b.done', () => calls.push('2'));
    bus.emit('b.done', undefined);
    bus.emit('b.done', undefined);
    expect(calls).toEqual(['1', '2', '2']);
  });

  it('egy handler hibája nem állítja meg a többit', () => {
    const bus = new EventBus<Events>();
    const spy = vi.fn();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    bus.on('b.done', () => {
      throw new Error('x');
    });
    bus.on('b.done', spy);
    bus.emit('b.done', undefined);
    expect(spy).toHaveBeenCalledOnce();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it('clear() minden feliratkozást töröl', () => {
    const bus = new EventBus<Events>();
    const spy = vi.fn();
    bus.on('a.hit', spy);
    bus.clear();
    bus.emit('a.hit', { n: 1 });
    expect(spy).not.toHaveBeenCalled();
  });
});
