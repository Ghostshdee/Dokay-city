/** Цэс — нэр, үнэ (₮). Бүгд зохиомол. */
export const MENU = [
  { id: 'suutei-tsai', name: 'Сүүтэй цай', price: 2000 },
  { id: 'boortsog', name: 'Боорцог', price: 1500 },
  { id: 'huushuur', name: 'Хуушуур', price: 3000 },
];

/** Захиалгын нийт үнэ. Цэсэнд байхгүй зүйл бол алдаа өгнө. */
export function total(order, menu = MENU) {
  return order.reduce((sum, { id, count }) => {
    const item = menu.find((m) => m.id === id);
    if (!item) throw new Error(`Цэсэнд алга: ${id}`);
    if (!Number.isInteger(count) || count < 1) throw new Error(`Тоо буруу: ${count}`);
    return sum + item.price * count;
  }, 0);
}

/** 2000 → «2,000 ₮» */
export const money = (n) => `${n.toString().replace(/\B(?=(\d{3})+$)/g, ',')} ₮`;
