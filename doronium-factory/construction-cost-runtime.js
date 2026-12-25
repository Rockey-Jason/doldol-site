/* Construction-material discounts use a persistent fractional remainder so
   whole-number item stacks receive an exact 5% discount over repeated builds. */
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;

export function quoteConstructionMaterials(materials={},carry={},multiplier=1){
 const rate=Math.max(0,Math.min(1,finite(multiplier,1)));
 const prior=carry&&typeof carry==="object"?carry:{};
 const nextCarry={...prior},charged={};
 for(const [rawID,rawQuantity] of Object.entries(materials||{})){
  const id=String(rawID),quantity=Number(rawQuantity);
  if(!id||!Number.isSafeInteger(quantity)||quantity<0)throw new TypeError("Construction material quantities must be non-negative safe integers");
  if(quantity===0)continue;
  const exact=quantity*rate+finite(prior[id],0);
  const debit=Math.max(0,Math.ceil(exact-1e-9));
  charged[id]=debit;
  nextCarry[id]=Number((exact-debit).toFixed(9));
  if(Math.abs(nextCarry[id])<1e-9)nextCarry[id]=0;
 }
 return {materials:charged,nextCarry,discountMultiplier:rate};
}
