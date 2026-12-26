#!/usr/bin/env node
'use strict';
const {resolve}=require('./ledger.cjs');
const fs=require('node:fs');
try {
  const raw=fs.readFileSync(0);
  if(raw.length>8388608) throw Error();
  const request=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  process.stdout.write(JSON.stringify(resolve(request))+'\n');
} catch {
  process.stdout.write(JSON.stringify(resolve(null))+'\n');
  process.exitCode=2;
}
