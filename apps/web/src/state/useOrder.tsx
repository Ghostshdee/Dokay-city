/* Тушаалын талбарын ноорог. Хаанаас ч (гэрийн жишээ зарлиг, агентын карт, хайлтын цонх)
   бичвэр, агентыг нь бэлдэж өгнө. Илгээхийг үргэлж хүн өөрөө дарна. */
import { createContext, useContext, useRef, useState, type ReactNode, type RefObject } from 'react';
import { go } from './route.js';

export type OrderState = {
  title: string; setTitle: (s: string) => void;
  /** Сонгосон агент; хоосон бол хот өөрөө чиглүүлнэ */
  agentId: string; setAgentId: (id: string) => void;
  aravtId: string; setAravtId: (id: string) => void;
  input: RefObject<HTMLInputElement>;
  /** Талбарыг бэлдээд фокуслана */
  prepare: (next: { title?: string; agentId?: string; aravtId?: string }) => void;
};

const Context = createContext<OrderState | null>(null);

export function useOrder(): OrderState {
  const order = useContext(Context);
  if (!order) throw new Error('OrderProvider дотор хэрэглэнэ');
  return order;
}

export function OrderProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState('');
  const [agentId, pickAgent] = useState('');
  const [aravtId, pickAravt] = useState('');
  const input = useRef<HTMLInputElement>(null);

  /* Агент, аравт хоёрын аль нэгэнд л өгнө */
  const setAgentId = (id: string) => { pickAgent(id); if (id) pickAravt(''); };
  const setAravtId = (id: string) => { pickAravt(id); if (id) pickAgent(''); };

  const prepare: OrderState['prepare'] = (next) => {
    if (next.title !== undefined) setTitle(next.title);
    if (next.agentId !== undefined) setAgentId(next.agentId);
    if (next.aravtId !== undefined) setAravtId(next.aravtId);
    /* Талбар нүүр хуудсанд л бий. Хуудас солигдож зурагдсаны дараа фокуслана. */
    if (!input.current) go('home');
    const focus = (left: number) => {
      if (!input.current) { if (left) requestAnimationFrame(() => focus(left - 1)); return; }
      input.current.focus();
      input.current.scrollIntoView({ block: 'center' });
    };
    requestAnimationFrame(() => focus(30));
  };

  return (
    <Context.Provider value={{ title, setTitle, agentId, setAgentId, aravtId, setAravtId, input, prepare }}>
      {children}
    </Context.Provider>
  );
}
