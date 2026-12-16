/* Read-only WQ1 serial transport. Also exported for hardware-free Node tests. */
(function(root){
  'use strict';
  const fields=['device_ms','v_before','v_after','v_tds','v_ph','ph','tds_est_ppm','after_ntu','sensor_fault','ph_calibrated','tds_calibrated','turb_calibrated','tds_units_verified','r','g','b','clear','color_ok'];
  const flags=['sensor_fault','ph_calibrated','tds_calibrated','turb_calibrated','tds_units_verified','color_ok'];
  function parseRecord(line){
    if(!line.startsWith('WQ1,'))return null;
    const parts=line.trim().split(',');
    if(parts.length!==fields.length+1)throw Error('Incomplete WQ1 record');
    const record={};
    fields.forEach((key,i)=>{
      const text=parts[i+1].trim();
      if(!text)throw Error('Missing serial field');
      const n=Number(text);
      if(!Number.isFinite(n)&&!/^nan$/i.test(text))throw Error('Invalid serial number');
      record[key]=n;
    });
    for(const key of flags)if(![0,1].includes(record[key]))throw Error('Invalid serial flag');
    if(!Number.isInteger(record.device_ms)||record.device_ms<0||record.device_ms>4294967295)throw Error('Invalid device time');
    for(const key of ['v_before','v_after','v_tds','v_ph'])if(!Number.isFinite(record[key])||record[key]<0||record[key]>5.5)throw Error('Invalid ADC voltage');
    for(const key of ['r','g','b','clear'])if(!Number.isInteger(record[key])||record[key]<0||record[key]>65535)throw Error('Invalid color channel');
    return record;
  }
  class LineBuffer {
    constructor(onLine){this.onLine=onLine;this.buffer='';this.dropping=false;}
    push(text){
      for(const ch of text){
        if(ch==='\n'){
          if(!this.dropping)this.onLine(this.buffer.replace(/\r$/,''));
          this.buffer='';this.dropping=false;
        }else if(!this.dropping){
          this.buffer+=ch;
          if(this.buffer.length>4096){this.buffer='';this.dropping=true;}
        }
      }
    }
  }
  class Connection {
    constructor({serial,onRecord,onState,onWarning}){
      this.serial=serial;this.onRecord=onRecord;this.onState=onState;this.onWarning=onWarning||(()=>{});
      this.port=null;this.reader=null;this.task=null;this.active=false;this.busy=false;
    }
    async connect(){
      if(this.busy||this.port)return;
      this.busy=true;this.onState('choosing');
      try{
        // Must be called directly from the user's click. No automatic port access.
        const port=await this.serial.requestPort();
        this.port=port;this.onState('opening');
        await port.open({baudRate:9600});
        this.active=true;this.onState('waiting');
        this.task=this.consume(port);
      }catch(error){
        if(this.port){try{await this.port.close();}catch{}this.port=null;}
        this.onState(error.name==='NotFoundError'?'cancelled':'error',error);
      }finally{this.busy=false;}
    }
    async consume(port){
      let failure;
      try{
        if(!port.readable)throw Error('Serial port has no readable stream');
        this.reader=port.readable.getReader();
        const decoder=new TextDecoder();
        const lines=new LineBuffer(line=>{
          try{const record=parseRecord(line);if(record&&this.active)this.onRecord(record);}
          catch(error){this.onWarning(error);}
        });
        while(this.active){
          const {value,done}=await this.reader.read();
          if(done)break;
          lines.push(decoder.decode(value,{stream:true}));
        }
      }catch(error){if(this.active)failure=error;}
      finally{
        this.active=false;
        if(this.reader){try{this.reader.releaseLock();}catch{}this.reader=null;}
        try{await port.close();}catch(error){failure=failure||error;}
        if(this.port===port)this.port=null;
        this.onState(failure?'error':'disconnected',failure);
      }
    }
    async disconnect(){
      if(this.busy)return;
      this.active=false;
      if(this.reader){try{await this.reader.cancel();}catch{}}
      if(this.task){await this.task;this.task=null;}
    }
  }
  const api={fields,parseRecord,LineBuffer,Connection};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.AquaSerial=api;
})(globalThis);
