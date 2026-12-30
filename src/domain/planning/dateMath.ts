const datePattern=/^(\d{4})-(\d{2})-(\d{2})$/;
const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function isValidDateKey(value:string):boolean{const m=datePattern.exec(value);if(!m)return false;const [,y,mo,d]=m;const date=new Date(Date.UTC(+y,+mo-1,+d));return date.getUTCFullYear()===+y&&date.getUTCMonth()===+mo-1&&date.getUTCDate()===+d;}
export function isValidTime(value:string):boolean{return timePattern.test(value);}
export function assertTimeZone(zone:string):void{try{new Intl.DateTimeFormat('en',{timeZone:zone}).format(0);}catch{throw new Error('A valid IANA timezone is required.');}}
export function addCalendarDays(key:string,days:number):string{if(!isValidDateKey(key)||!Number.isInteger(days))throw new Error('A valid date and whole-day offset are required.');const [y,m,d]=key.split('-').map(Number);const x=new Date(Date.UTC(y,m-1,d+days));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,'0'),String(x.getUTCDate()).padStart(2,'0')].join('-');}
export function dateKeyAt(timestamp:number,zone:string):string{assertTimeZone(zone);const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(timestamp));const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
export function monthGridDates(month:string):string[]{if(!/^\d{4}-\d{2}$/.test(month))throw new Error('Month must use YYYY-MM format.');const [y,m]=month.split('-').map(Number);if(m<1||m>12)throw new Error('Month is invalid.');const first=new Date(Date.UTC(y,m-1,1));const start=new Date(Date.UTC(y,m-1,1-first.getUTCDay()));return Array.from({length:42},(_,i)=>{const d=new Date(start);d.setUTCDate(start.getUTCDate()+i);return [d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('-');});}
export function zonedDateTimeToEpoch(date: string, time: string, timeZone: string): number {
  if (!isValidDateKey(date) || !isValidTime(time)) throw new Error('Date or time is invalid.');
  assertTimeZone(timeZone);
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  for (let index = 0; index < 5; index += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
    const observed = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    const delta = target - observed;
    guess += delta;
    if (delta === 0) return guess;
  }
  throw new Error('The selected local time does not exist in this timezone.');
}
