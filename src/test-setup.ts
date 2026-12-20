// Minden teszt előtt fut. A Dexie modul-betöltéskor rögzíti az `indexedDB` globált,
// ezért a fake-indexeddb-nek minden import előtt jelen kell lennie (jsdom-ban nincs IndexedDB).
import 'fake-indexeddb/auto';
