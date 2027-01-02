// REVIEW ONLY. Civil calendar independent of installation/registration and DST.
// No clock, localStorage, network or side effects in this module.
const DATE=/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/;
const DAY_MS=86400000;
function civil(value){
 if(typeof value!=='string'||!DATE.test(value))throw Error('invalid_civil_date');
 const [y,m,d]=value.split('-').map(Number),time=Date.UTC(y,m-1,d);
 if(new Date(time).toISOString().slice(0,10)!==value)throw Error('invalid_civil_date');
 return {y,m,d,time};
}
export function localCivilDate(date=new Date()){
 if(!(date instanceof Date)||!Number.isFinite(date.getTime()))throw Error('invalid_civil_date');
 const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 civil(key);return key;
}
export function dailyCalendarPosition(kind,date,anchor=null){
 const {y,m,d,time}=civil(date);
 if(kind==='word'){
  if(anchor!==null)throw Error('unexpected_anchor');
  // Feb 29 repeats Feb 28; March 1 remains the same entry in every year.
  const day=(Date.UTC(2021,m-1,m===2&&d===29?28:d)-Date.UTC(2021,0,1))/DAY_MS+1;
  return {day,total:365,cycle:String(y),date};
 }
 if(kind!=='faith'||anchor===null)throw Error('invalid_daily_kind');
 const offset=(time-civil(anchor).time)/DAY_MS;
 if(offset<0)return null;
 return {day:offset%435+1,total:435,cycle:String(Math.floor(offset/435)+1),date};
}
