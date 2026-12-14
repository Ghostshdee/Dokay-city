export type Chunk = { file: string; title: string; text: string; refs: [number,number][] };

export function sections(md: string, file: string): Chunk[] {
  const heads = [...md.matchAll(/^##[ \t]+(.+)$/gm)];
  return heads.map((head,i) => {
    const title = head[1]!.trim();
    const text = md.slice(head.index + head[0].length, heads[i+1]?.index).trim();
    const refs = [...title.matchAll(/§\s*(\d{1,3})(?:\s*[–-]\s*(\d{1,3}))?/g)]
      .map(([,a,b]): [number,number] => [Number(a),Number(b ?? a)]);
    return { file,title,text,refs };
  });
}

const ending = /(?:ийг|ыг|ийн|ын|ий|ны|ний|тай|тэй|той|руу|рүү|аас|ээс|оос|өөс|аар|ээр|оор|өөр|г|д|т|ы|и|н)$/;
const vowel = /[аэиоуөүыяеёю]/;
const stem = (s: string) => s.replace(ending,'');
const words = (s: string) => s.toLowerCase().match(/\p{L}{3,}|(?<!\d)\d{4}(?!\d)/gu) ?? [];
const skip = 'гэж юу хэн вэ бэ яагаад ямар тухай нууц товчоо монголын бичсэн байсан яаж хэзээ гэдэг байв зүйл дугаар'.split(' ');

function matches(a: string,b: string) {
  if (a === b) return true;
  if (a[0] !== b[0]) return false;
  const [short,long] = a.length <= b.length ? [a,b] : [b,a];
  let n = 0;
  while (n < short.length && short[n] === long[n]) n++;
  if (n === short.length) return n >= 5 || long.slice(n).match(ending)?.index === 0;
  if (n >= 5 && n >= short.length * .7) return true;
  const x = stem(a), y = stem(b);
  if (Math.min(x.length,y.length) < 3) return false;
  if (x === y) return true;
  // Нөхцөл залгахад балархай эгшиг гээгдэж болно.
  const [base,full] = x.length < y.length ? [x,y] : [y,x];
  if (full.length !== base.length + 1) return false;
  let i = 0;
  while (base[i] === full[i]) i++;
  return vowel.test(full[i]!) && full.slice(i+1) === base.slice(i);
}

export function search(chunks: Chunk[], q: string, limit = 3): Chunk[] {
  const ref = /§\s*(\d+)|(?:^|\D)(\d+)\s*(?:-р|дугаар)\s*зүйл/i.exec(q);
  if (ref) {
    const num = Number(ref[1] ?? ref[2]);
    return chunks.filter(c => c.refs.some(([a,b]) => a <= num && num <= b)).slice(0,limit);
  }
  const terms = [...new Set(words(q))].filter(t => !skip.some(w => matches(t,w)));
  if (!terms.length) return [];
  const scores = chunks.map(chunk => ({ chunk, title: words(chunk.title), body: words(chunk.text), score: 0 }));
  for (const term of terms) {
    const hit = (word: string) => matches(term,word);
    const weights = scores.map(c => c.title.some(hit) ? 5 : c.body.some(hit) ? 1 : 0);
    const idf = Math.log(1 + chunks.length / (1 + weights.filter(Boolean).length));
    scores.forEach((c,i) => { c.score += weights[i]! * idf; });
  }
  return scores.filter(c => c.score > 0).sort((a,b) => b.score - a.score).slice(0,limit).map(c => c.chunk);
}
