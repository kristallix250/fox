// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique,ratio,date,dateValue,specialtyTools} from './disciplines.mjs';
const pct=number(0,1);
export const marketingSpecialist={
 ...specialtyTools('marketing'),
 marketing_funnel:tool('Berechnet jede Funnel-Conversion, Gesamtrate und Abbruch.',obj({stages:arr(obj({id,people:cnt}),2,20)}),({stages})=>{
  unique(stages.map(x=>x.id),'Stufe');for(let i=1;i<stages.length;i++)if(stages[i].people>stages[i-1].people)stop('Funnel muss dieselbe Kohorte abbilden.');
  return {stages:stages.map((s,i)=>({...s,conversion_from_previous:i?ratio(s.people,stages[i-1].people):null,lost:i?stages[i-1].people-s.people:0})),overall:ratio(stages.at(-1).people,stages[0].people)};
 }),
 marketing_kpi:tool('CTR, CPC, CPM, CPA, Conversion Rate, ROAS und CAC aus Messdaten.',obj({impressions:cnt,clicks:cnt,conversions:cnt,new_customers:cnt,spend_cents:n,revenue_cents:n}),a=>{
  if(a.clicks>a.impressions||a.conversions>a.clicks||a.new_customers>a.conversions)stop('Zahlen müssen denselben geordneten Messfunnel beschreiben.');
  return {ctr:ratio(a.clicks,a.impressions),cpc_cents:ratio(a.spend_cents,a.clicks),cpm_cents:ratio(a.spend_cents*1000,a.impressions),cpa_cents:ratio(a.spend_cents,a.conversions),conversion_rate:ratio(a.conversions,a.clicks),roas:ratio(a.revenue_cents,a.spend_cents),cac_cents:ratio(a.spend_cents,a.new_customers)};
 }),
 marketing_budget_pacing:tool('Soll-Ist-Ausgaben, Restbudget und Tagesrate für den verbleibenden Zeitraum.',obj({budget_cents:n,spent_cents:n,total_days:integer(1,366),elapsed_days:integer(0,366)}),a=>{
  if(a.elapsed_days>a.total_days)stop('Zeitraum überschritten.');
  const expected=a.budget_cents*a.elapsed_days/a.total_days,remaining=a.budget_cents-a.spent_cents,days=a.total_days-a.elapsed_days;
  return {expected_spend_cents:expected,variance_cents:a.spent_cents-expected,remaining_cents:remaining,days_left:days,remaining_daily_cents:days?Math.max(0,remaining)/days:null,overspent:remaining<0};
 }),
 marketing_ab_test:tool('Zweiseitiger Zwei-Stichproben-Anteilstest (Normalapproximation); Effekt und Unsicherheit.',obj({control:obj({visitors:integer(1,1e9),conversions:cnt}),variant:obj({visitors:integer(1,1e9),conversions:cnt}),alpha:number(.001,.1)}),a=>{
  const c=a.control,v=a.variant;if(c.conversions>c.visitors||v.conversions>v.visitors)stop('Conversions überschreiten Besucher.');
  const p=c.conversions/c.visitors,q=v.conversions/v.visitors,pooled=(c.conversions+v.conversions)/(c.visitors+v.visitors),se=Math.sqrt(pooled*(1-pooled)*(1/c.visitors+1/v.visitors));
  const z=se?(q-p)/se:null;const enough=[pooled*c.visitors,(1-pooled)*c.visitors,pooled*v.visitors,(1-pooled)*v.visitors].every(x=>x>=10);
  // Standard normal CDF approximation, maximum absolute error about 7.5e-8.
  const tail=x=>{const t=1/(1+.2316419*x);return Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));};
  const pval=z===null||!enough?null:Math.min(1,2*tail(Math.abs(z))),u=1.95996398454*Math.sqrt(p*(1-p)/c.visitors+q*(1-q)/v.visitors);
  return {control_rate:p,variant_rate:q,absolute_lift:q-p,relative_lift:p?((q-p)/p):null,z,p_value:pval,ci95:[Math.max(-1,q-p-u),Math.min(1,q-p+u)],sufficient_approximation:enough,significant:pval===null?null:pval<a.alpha,note:'Nur bei unabhängigen randomisierten Gruppen und vorab festgelegter Auswertung; kein Kausalitätsnachweis bei Beobachtungsdaten.'};
 }),
 marketing_ltv:tool('Diskontierter Deckungsbeitrag über eine vorgegebene Retentions-Kurve; kein Marktforecast.',obj({monthly_revenue_cents:n,monthly_cost_cents:n,retention:arr(pct,1,120),monthly_discount_rate:number(0,1),cac_cents:n}),a=>{
  if(a.retention.some((v,i)=>i&&v>a.retention[i-1]))stop('Survival-Kurve muss monoton fallen.');
  const value=a.retention.reduce((s,p,i)=>s+p*(a.monthly_revenue_cents-a.monthly_cost_cents)/(1+a.monthly_discount_rate)**i,0);
  return {discounted_ltv_cents:value,net_after_acquisition_cents:value-a.cac_cents,ltv_cac:ratio(value,a.cac_cents)};
 }),
 marketing_keyword_priority:tool('Priorisiert vorgegebene Keywords nach Nachfrage, Relevanz und Schwierigkeit (offengelegte Heuristik).',obj({keywords:arr(obj({id,monthly_searches:cnt,relevance:pct,difficulty:pct,intent:choice('informational','navigational','commercial','transactional')}),1,200)}),a=>{
  unique(a.keywords.map(k=>k.id),'Keyword');return {ranking:a.keywords.map(k=>({...k,score:Math.log1p(k.monthly_searches)*k.relevance*(1-k.difficulty)})).sort((x,y)=>y.score-x.score||x.id.localeCompare(y.id)),note:'Keine Live-Suchvolumen, keine Rankings oder Garantien.'};
 }),
 marketing_utm:tool('Erzeugt einen kanonischen HTTPS-UTM-Link ohne Netzwerkzugriff.',obj({url:str(2000),source:str(100),medium:str(100),campaign:str(160),content:str(160)},['url','source','medium','campaign']),a=>{
  let u;try{u=new URL(a.url)}catch{stop('Ungültige URL.');}
  if(u.protocol!=='https:'||u.username||u.password)stop('Nur HTTPS ohne Zugangsdaten.');
  for(const [k,v] of Object.entries(a))if(k!=='url')u.searchParams.set('utm_'+k,v);return {url:u.href};
 }),
 marketing_attribution:tool('Vergleicht First-, Last-Touch und lineare Attribution auf vorgegebenen Journeys.',obj({journeys:arr(obj({touches:arr(id,1,30),revenue_cents:n}),1,300)}),({journeys})=>{
  const m=new Map();const get=k=>{if(!m.has(k))m.set(k,{channel:k,first:0,last:0,linear:0});return m.get(k)};
  for(const j of journeys){get(j.touches[0]).first+=j.revenue_cents;get(j.touches.at(-1)).last+=j.revenue_cents;for(const k of j.touches)get(k).linear+=j.revenue_cents/j.touches.length;}
  return {channels:[...m.values()],note:'Attribution verteilt beobachteten Umsatz, misst keine Inkrementalität.'};
 }),
 marketing_content_brief:tool('Kanalbezogener Entwurfsbrief mit Evidenzpflicht und klarer CTA.',obj({product:str(100),audience:str(160),pain_point:str(200),benefit:str(200),proof:str(250),channel:choice('search','social','email','landing','video'),cta:str(100)}),a=>({status:'draft',headline:a.benefit,audience:a.audience,argument:{problem:a.pain_point,product:a.product,proof:a.proof},channel:a.channel,cta:a.cta,checks:['Claim-Beleg prüfen','Rechte und Datenschutz prüfen','Owner-Freigabe'],published:false})),
 marketing_scenarios:tool('Szenarien ohne erfundene Prognosen: Reichweite, Klicks, Umsatz, Marge.',obj({scenarios:arr(obj({id,impressions:cnt,ctr:pct,conversion_rate:pct,price_cents:n,cost_per_conversion_cents:n,spend_cents:n}),1,20)}),a=>{unique(a.scenarios.map(s=>s.id),'Szenario');return {scenarios:a.scenarios.map(s=>{const conversions=s.impressions*s.ctr*s.conversion_rate,revenue=conversions*s.price_cents;return {id:s.id,expected_conversions:conversions,revenue_cents:revenue,contribution_cents:revenue-conversions*s.cost_per_conversion_cents-s.spend_cents,roas:ratio(revenue,s.spend_cents)}}),note:'Szenariorechnung mit Eingaben, keine Marktprognose.'};})
};
