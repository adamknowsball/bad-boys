// Sets the password of the F4 admin menu. Only a salted, slow hash of it goes into the repository.
// Usage: printf '%s' 'the password' | node tools/admin-password.mjs
import {webcrypto as c} from 'node:crypto';import fs from 'node:fs';
const p=fs.readFileSync(0,'utf8').trim();if(p.length<9){console.error('Use at least 9 characters: the hash is public, a short password can be guessed.');process.exit(1)}
const hex=b=>Buffer.from(b).toString('hex'),salt=c.getRandomValues(new Uint8Array(16)),n=1000000,k=await c.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']);
fs.writeFileSync(new URL('../src/adminkey.json',import.meta.url),JSON.stringify({salt:hex(salt),n,hash:hex(await c.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:n},k,256))})+'\n');console.log('Admin password set.');
