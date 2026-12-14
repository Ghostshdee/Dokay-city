/* Энэ хөтчид л хадгалагдах жижиг сонголтууд (localStorage). Хадгалж чадахгүй бол
   (хувийн цонх г.м.) зөвхөн нээлттэй байх хугацаанд үйлчилнэ. */
import { useState } from 'react';

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`dokay.${key}`);
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch { return fallback; }
}

export function useStored<T>(key: string, fallback: T): [T, (value: T) => void] {
  const [value, set] = useState(() => read(key, fallback));
  return [value, (next) => {
    set(next);
    try { localStorage.setItem(`dokay.${key}`, JSON.stringify(next)); } catch { /* зөвхөн энэ удаад */ }
  }];
}

const DAY = 24 * 60 * 60 * 1000;

/** «Хойшлуулах» — шуурхай самбарын мөрийг нэг өдөр нууна. Юу ч устгахгүй. */
export function useSnooze() {
  const [all, save] = useStored<Record<string, number>>('snooze', {});
  const now = Date.now();
  const live = Object.fromEntries(Object.entries(all).filter(([, until]) => until > now));
  return {
    has: (key: string) => key in live,
    add: (key: string) => save({ ...live, [key]: now + DAY }),
    count: (prefix: string) => Object.keys(live).filter((k) => k.startsWith(prefix)).length,
    clear: (prefix: string) => save(Object.fromEntries(Object.entries(live).filter(([k]) => !k.startsWith(prefix)))),
  };
}
