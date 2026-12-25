import { describe, expect, it } from 'vitest';
import { setup } from './helpers';

const cash = { customerId: null, discount: 0, upi: 0 };

async function shopWithTomato() {
  const s = await setup();
  const tomato = s.item('Tomato'); // ₹30/kg
  const sell = (kg: number) => s.repo.saveBill(s.shop, { ...cash, cash: kg * 3000, lines: [{ item: tomato, qtyMilli: kg * 1000 }] });
  const stats = async () => (await s.repo.itemStats(s.shop.id)).find((x) => x.item_id === tomato.id)!;
  return { ...s, tomato, sell, stats };
}

describe('sold quantity and stock', () => {
  it('counts what was sold, today and in total, without cancelled bills', async () => {
    const { repo, shop, sell, stats, clock } = await shopWithTomato();
    expect(await stats()).toMatchObject({ sold_today: 0, sold_total: 0, stock_milli: null, left_milli: null });
    await sell(3);
    clock.now = new Date(2026, 0, 16, 10, 0);
    await sell(2);
    await repo.voidBill(shop.id, (await sell(5)).id);
    expect(await stats()).toMatchObject({ sold_today: 2000, sold_total: 5000, stock_milli: null, left_milli: null });
  });
  it('subtracts sales and spoiled goods from the day stock was first entered', async () => {
    const { repo, shop, tomato, sell, stats, clock } = await shopWithTomato();
    await sell(4); // the day before: not part of this stock
    clock.now = new Date(2026, 0, 16, 10, 0);
    await sell(2); // same day, before the owner typed the stock
    await repo.addStock(shop.id, tomato, 'in', 20_000);
    const bill = await sell(3);
    await repo.addStock(shop.id, tomato, 'out', 1500);
    expect(await stats()).toMatchObject({ sold_total: 9000, stock_milli: 18_500, left_milli: 13_500 });
    await repo.voidBill(shop.id, bill.id);
    expect((await stats()).left_milli).toBe(16_500);
  });
  it('never blocks a sale when the stock runs out', async () => {
    const { repo, shop, tomato, sell, stats } = await shopWithTomato();
    await repo.addStock(shop.id, tomato, 'in', 1000);
    await sell(3);
    expect((await stats()).left_milli).toBe(-2000);
  });
  it('refuses quantities that make no sense', async () => {
    const { repo, shop, tomato } = await shopWithTomato();
    for (const bad of [0, -1000, 1.5, 10_000_001]) await expect(repo.addStock(shop.id, tomato, 'in', bad)).rejects.toMatchObject({ key: 'errQty' });
    await expect(repo.addStock(shop.id, { id: tomato.id, unit: 'piece' }, 'in', 1500)).rejects.toMatchObject({ key: 'errQty' });
  });
  it('a new item can start with stock, or is not added at all', async () => {
    const { repo, shop } = await shopWithTomato();
    const names = { en: 'Mango', hi: '', ta: '', unit: 'piece' as const };
    await expect(repo.addItem(shop, names, 2500)).rejects.toMatchObject({ key: 'errQty' });
    expect((await repo.items(shop.id)).some((i) => i.name_en === 'Mango')).toBe(false);
    await repo.addItem(shop, names, 24_000);
    const mango = (await repo.items(shop.id)).find((i) => i.name_en === 'Mango')!;
    expect((await repo.itemStats(shop.id)).find((s) => s.item_id === mango.id)).toMatchObject({ left_milli: 24_000 });
  });
});

describe('deleting an item', () => {
  it('hides it, keeps old bills and analytics, and can be undone', async () => {
    const { repo, shop, tomato, sell } = await shopWithTomato();
    const bill = await sell(2);
    const today = '2026-01-15';
    const before = await repo.analytics(shop.id, today, today);
    expect(before.items).toMatchObject([{ name_en: 'Tomato', unit: 'kg', qty_milli: 2000, sales: 6000 }]);

    await repo.setItemActive(shop.id, tomato.id, false);
    expect((await repo.items(shop.id)).some((i) => i.id === tomato.id)).toBe(false);
    expect((await repo.deletedItems(shop.id)).map((i) => i.name_en)).toEqual(['Tomato']);
    expect((await repo.bill(bill.id)).lines).toEqual(bill.lines);
    expect(await repo.analytics(shop.id, today, today)).toEqual(before);

    await repo.setItemActive(shop.id, tomato.id, true);
    expect((await repo.items(shop.id)).find((i) => i.id === tomato.id)).toEqual(tomato);
    expect(await repo.deletedItems(shop.id)).toEqual([]);
  });
});
