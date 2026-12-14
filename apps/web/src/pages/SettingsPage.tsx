/* Тохиргоо: хөдөлгүүр, дүрэм, зөвшөөрөл, ажлын хавтас. Хөдөлгүүрийг эндээс солино; бусдыг нь config/ файлд засна. */
import { useEffect, useState } from 'react';
import { get } from '../api/client.js';
import type { EngineMode, Integration, Settings } from '../api/types.js';
import { Laws } from '../panels/Laws.js';
import { useCity } from '../state/useCity.js';
import { ENGINE_MN } from '../state/engine.js';

const INTEGRATIONS: Record<Integration, [string, string]> = {
  claudeChat: ['Claude Code-ийн яриа', 'Энэ хавтсанд хийсэн ярианы сүүлийн мөрүүд зарлигийн самбарт гарна.'],
  codexActivity: ['Codex-ийн байдал', 'Codex ажиллаж байхад хоёр дахь дүр Их гэрийн хажууд гарч ирнэ.'],
  usageProbe: ['Ашиглалтын хязгаар', '10 минут тутам шалгана. Бага хэмжээний зардалтай.'],
  battery: ['Батерей', 'Зөөврийн компьютерын цэнэг зүүн дээд талд гарна (Windows).'],
};

const FILES: [string, string][] = [
  ['config/city.json', 'Хотын нэр, дүрэм, зөвшөөрөл, ажлын хавтас, холболт'],
  ['config/departments.json', 'Гэрүүд: нэр, үүрэг, өнгө, байрлал'],
  ['config/agents.json', 'Агентууд: нэр, үүрэг, загвар, эрх, ур чадвар'],
  ['config/routing.json', 'Ямар үгтэй зарлиг аль гэрт очих'],
  ['config/finance.json', 'Валют, сарын тогтмол төлбөр'],
  ['skills/', 'Агентын бичмэл заавар'],
  ['config/*.local.json', 'Таны өөрийн хувилбар. Git-д орохгүй тул шинэчлэлтэд дарагдахгүй'],
];

function EngineSection() {
  const { city, health, setEngine } = useCity();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  if (!health) return null;
  const { mode, claude, codex } = health.engine;
  const real = mode !== 'demo';

  const change = async (next: EngineMode) => {
    setError('');
    setAsking(false);
    try { await setEngine(next); } catch (e) { setError((e as Error).message); }
  };
  return (
    <section className="board" aria-labelledby="engine-h">
      <h2 id="engine-h">Хөдөлгүүр</h2>
      <p>Агентын хариуг юу бичих вэ. Одоо: <b>{ENGINE_MN[mode]}</b>.</p>
      <div className="view-switch" role="group" aria-label="Хөдөлгүүр">
        <button aria-pressed={!real} onClick={() => void change('demo')}>Жишээ</button>
        <button aria-pressed={real} onClick={() => { if (!real) setAsking(true); }}>Бодит</button>
      </div>
      {asking && (
        <div className="approval">
          <p>Бодит горимд агентын уншсан файл Claude, Codex-ийн сервер рүү очно, таны эрхээс зардал хасагдана.</p>
          <div className="actions">
            <button className="btn" onClick={() => void change('auto')}>Ойлголоо, асаах</button>
            <button className="btn btn-ghost" onClick={() => setAsking(false)}>Болих</button>
          </div>
        </div>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      <dl className="facts">
        <div><dt>Claude Code</dt><dd>{claude.found ? 'суусан' : 'олдсонгүй'}</dd></div>
        <div><dt>Codex</dt><dd>{codex.found ? 'суусан' : 'олдсонгүй'}</dd></div>
      </dl>
      {!claude.found && !codex.found && (
        <p className="note">
          Бодит горимд аль нэг нь хэрэгтэй. <a href="https://code.claude.com/docs" target="_blank" rel="noopener noreferrer">Claude Code</a>-ийг
          суулгаад терминалд <code>claude</code> гэж нэг удаа нэвтэрнэ. Дараа нь хотоо дахин асаана. API түлхүүр хэрэггүй.
        </p>
      )}
    </section>
  );
}

export function SettingsPage() {
  const { city, agentOf } = useCity();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { get<Settings>('settings').then(setSettings).catch((e: Error) => setError(e.message)); }, []);

  const { policy } = city;
  const auditor = agentOf(city.auditor)?.mnName;
  const commands = settings?.commands.filter((c) => c.enabled) ?? [];
  const rules: [string, boolean, string][] = [
    ['Файл өөрчлөх', policy.write, policy.write ? 'Агент зөвшөөрөл авсны дараа өөрийн хавтсанд бичнэ.' : 'Агентууд зөвхөн уншина, юу ч өөрчлөхгүй.'],
    ['Автомат хэрэгжүүлэлт', policy.autoApply, policy.autoApply
      ? `${auditor ?? 'Нягтлагч'} зөвшөөрсөн төлөвлөгөө танаас асуухгүйгээр хэрэгжинэ.` : 'Төлөвлөгөө бүрийг та өөрөө зөвшөөрнө.'],
    ['Интернэт', policy.web, policy.web ? 'Эрхтэй агентууд интернэтээс хайж болно.' : 'Агентууд зөвхөн ажлын хавтасны файлаас хариулна.'],
    ['Тушаал ажиллуулах', commands.length > 0, commands.length ? commands.map((c) => c.note).join(' ') : 'Агентууд ямар ч программ ажиллуулахгүй.'],
  ];

  return (
    <>
      <h1>Тохиргоо</h1>
      <p className="page-sub">Одоогийн тохиргоо. Өөрчлөхдөө доорх файлуудыг засаад хотоо дахин асаана.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <EngineSection />

      {city.laws.length > 0 && <section className="board" aria-labelledby="laws-h"><h2 id="laws-h">Хотын дүрэм</h2><Laws /></section>}

      <section className="board" aria-labelledby="policy-h">
        <h2 id="policy-h">Зөвшөөрөл</h2>
        <ul className="rules">
          {rules.map(([label, on, text]) => <li key={label}><b>{label}</b> <span className={on ? 'on' : 'off'}>{on ? 'асаалттай' : 'унтраалттай'}</span><p>{text}</p></li>)}
          {settings && settings.forbidden.length > 0 && <li><b>Хаалттай хавтас</b><p><code>{settings.forbidden.join(', ')}</code>. Ямар ч агент уншиж чадахгүй.</p></li>}
          <li><b>Зэрэг ажиллах</b><p>Хамгийн ихдээ {policy.maxParallel} агент.</p></li>
        </ul>
      </section>

      {settings && (
        <section className="board" aria-labelledby="space-h">
          <h2 id="space-h">Ажлын хавтас</h2>
          <p><code>{settings.workspace.path}</code></p>
          <p className="note">{settings.workspace.starter ? 'Туршиж үзэх жишээ хавтас. Агентууд үүнээс гадуур уншихгүй, бичихгүй.' : 'Агентууд үүнээс гадуур уншихгүй, бичихгүй.'}</p>
          <dl className="facts">
            {settings.folders.map((f) => <div key={f.label}><dt>{f.label}</dt><dd><code>{f.path}</code>{!f.exists && ' (алга)'}</dd></div>)}
          </dl>
        </section>
      )}

      <section className="board" aria-labelledby="own-h">
        <h2 id="own-h">Өөрийн болгох</h2>
        <dl className="files">{FILES.map(([file, text]) => <div key={file}><dt><code>{file}</code></dt><dd>{text}</dd></div>)}</dl>
      </section>

      <section className="board" aria-labelledby="links-h">
        <h2 id="links-h">Нэмэлт холболт</h2>
        <ul className="rules">
          {(Object.keys(INTEGRATIONS) as Integration[]).map((id) => {
            const on = city.integrations[id];
            return <li key={id}><b>{INTEGRATIONS[id][0]}</b> <span className={on ? 'on' : 'off'}>{on ? 'асаалттай' : 'унтраалттай'}</span><p>{INTEGRATIONS[id][1]}</p></li>;
          })}
        </ul>
        <p className="note"><code>config/city.local.json</code> файлын <code>integrations</code> хэсэгт асаана.</p>
      </section>
    </>
  );
}
