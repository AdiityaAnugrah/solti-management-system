import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('demo reset shell script uses LF so systemctl unit arguments contain no carriage return',async()=>{
 const script=await readFile(new URL('../../deployment/scripts/reset-demo.sh',import.meta.url));
 assert.equal(script.includes(0x0d),false,'reset-demo.sh must not contain CRLF or stray CR bytes');
});
