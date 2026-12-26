// Explicit word forms only. Never change arbitrary suffixes or accept near misses.
const sameSpelling = (() => {
 const variants = new Map();
 for(const pair of [
  'endeavour endeavor','labour labor','behaviour behavior','behavioural behavioral',
  'programme program','scepticism skepticism','mesmerised mesmerized',
  'industrialisation industrialization','internalise internalize','paralysed paralyzed',
  'realised realized','emphasising emphasizing','memorialise memorialize',
  'mobilised mobilized','revolutionised revolutionized','utilisation utilization',
  'vaporisation vaporization','anti-ageing anti-aging','ageing aging',
  'aesthetically esthetically','impostor imposter','benefiting benefitting',
  'coordinated co-ordinated','colour color','favourite favorite','honour honor',
  'centre center','theatre theater','travelling traveling','travelled traveled',
  'recognised recognized','organised organized','organisation organization',
  'prioritise prioritize','prioritised prioritized','prioritisation prioritization',
  'fully-fledged full-fledged','aesthetically esthetically',
  'policy-makers policymakers','racoon raccoon','mobilised mobilized',
  'judgement judgment','defence defense','analyse analyze','grey gray'
 ]){
  const [a,b]=pair.split(' ');
  variants.set(a,b);
 }
 const standard=s=>{const w=s.trim().toLowerCase().replaceAll('’',"'");return variants.get(w)||w};
 return (a,b)=>standard(a)===standard(b);
})();
