import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

// Туршилтын тогтмол өгөгдлийг түр хавтаст задална. Машины тохиргоо, дэгээ хэрэглэхгүй.
export function repository(root: string) {
  const dir = path.join(root,'.git');
  fs.mkdirSync(path.join(dir,'refs/heads'),{recursive:true});
  function object(type: string, data: Buffer) {
    const body = Buffer.concat([Buffer.from(type + ' ' + data.length + '\0'),data]);
    const key = createHash('sha1').update(body).digest('hex');
    const folder = path.join(dir,'objects',key.slice(0,2));
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,key.slice(2)),deflateSync(body));
    return key;
  }
  const tree = Buffer.concat(['a.md','a.txt','b.md'].map((file,i) => {
    const data = Buffer.from(['хуучин\n','нэг','хөндөхгүй\n'][i]!);
    fs.writeFileSync(path.join(root,file),data);
    return Buffer.concat([Buffer.from('100644 ' + file + '\0'),Buffer.from(object('blob',data),'hex')]);
  }));
  const user = 'Test <test@example.invalid> 1000000000 +0000';
  const head = Buffer.from('tree ' + object('tree',tree) + '\nauthor ' + user + '\ncommitter ' + user + '\n\nЭхний хувилбар\n');
  fs.writeFileSync(path.join(dir,'refs/heads/main'),object('commit',head) + '\n');
  fs.writeFileSync(path.join(dir,'HEAD'),'ref: refs/heads/main\n');
  execFileSync('git',['read-tree','HEAD'],{cwd:root,stdio:'ignore'});
}
