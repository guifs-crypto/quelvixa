'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const CRC_TABLE=Array.from({length:256},(_,n)=>{
  let c=n;
  for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
  return c>>>0;
});
function crc32(buffer){
  let crc=0xffffffff;
  for(const byte of buffer)crc=CRC_TABLE[(crc^byte)&0xff]^(crc>>>8);
  return (crc^0xffffffff)>>>0;
}
function verifyPng(fileName,expectedSize){
  const bytes=fs.readFileSync(path.join(root,fileName));
  assert.ok(bytes.length>40,fileName+' is unexpectedly small');
  assert.deepEqual(bytes.subarray(0,8),SIGNATURE,fileName+' has an invalid PNG signature');
  let offset=8,header=null,palette=null,ended=false;
  const compressed=[];
  while(offset+12<=bytes.length){
    const length=bytes.readUInt32BE(offset);
    const type=bytes.toString('ascii',offset+4,offset+8);
    const dataStart=offset+8,dataEnd=dataStart+length,crcOffset=dataEnd;
    assert.ok(crcOffset+4<=bytes.length,'Truncated PNG chunk: '+type);
    const storedCrc=bytes.readUInt32BE(crcOffset);
    const actualCrc=crc32(bytes.subarray(offset+4,dataEnd));
    assert.equal(storedCrc,actualCrc,'Invalid PNG CRC in '+type);
    const data=bytes.subarray(dataStart,dataEnd);
    if(type==='IHDR')header=data;
    else if(type==='PLTE')palette=data;
    else if(type==='IDAT')compressed.push(data);
    else if(type==='IEND'){ended=true;break;}
    offset=crcOffset+4;
  }
  assert.ok(header,'PNG is missing IHDR');
  assert.ok(palette&&palette.length>=6,'PNG is missing a two-colour palette');
  assert.ok(ended,'PNG is missing IEND');
  const width=header.readUInt32BE(0),height=header.readUInt32BE(4);
  assert.equal(width,expectedSize,fileName+' width is incorrect');
  assert.equal(height,expectedSize,fileName+' height is incorrect');
  assert.equal(header[8],1,'Expected a 1-bit indexed PNG');
  assert.equal(header[9],3,'Expected indexed-colour PNG');
  assert.equal(header[12],0,'Interlaced PNG is not expected');
  const raw=zlib.inflateSync(Buffer.concat(compressed));
  const rowBytes=Math.ceil(width/8),stride=rowBytes+1;
  assert.equal(raw.length,stride*height,'PNG pixel data length is invalid');
  for(let y=0;y<height;y++)assert.equal(raw[y*stride],0,'Unsupported PNG row filter');
}
verifyPng('icon-192.png',192);
verifyPng('icon-512.png',512);
console.log('QUELVIXA PWA image tests passed: valid PNG signatures, dimensions, CRC chunks and decoded pixel data.');
