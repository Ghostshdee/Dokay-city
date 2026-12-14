export type DistrictTask = { department: string; status: string; finished_at?: string | null };

export const STATE_LABELS = {
  working: 'ажиллаж байна',
  waiting: 'зөвшөөрөл хүлээж байна',
  broken: 'алдаа гарсан',
};

/** Нэг гэрийн төлөв. Алдааг 24 цаг харуулна; дараа нь амжилттай ажил хийвэл алдаа арилна. */
export function districtState(tasks: readonly DistrictTask[], department: string, now: number) {
  const local = tasks.filter((t) => t.department === department);
  const done = local.filter((t) => t.status === 'DONE').map((t) => Date.parse(t.finished_at ?? ''));
  const waiting = local.some((t) => t.status === 'APPROVAL');
  const working = local.some((t) => t.status === 'IN_PROGRESS');
  const broken = local.some((t) => {
    const at = Date.parse(t.finished_at ?? '');
    return t.status === 'FAILED' && at <= now && now - at <= 24 * 60 * 60 * 1000
      && !done.some((d) => d > at && d <= now);
  });
  return {
    waiting, working, broken,
    labels: [waiting && STATE_LABELS.waiting, working && STATE_LABELS.working, broken && STATE_LABELS.broken]
      .filter(Boolean).join(', '),
  };
}
