// SPDX-License-Identifier: AGPL-3.0-or-later
// Private operator configuration, local-only legal previews, fail-closed publication readiness.
import {escapeHtml} from './adaptive-design.mjs';
import {readOwnerFile} from './architects-signing.mjs';
const required=s=>typeof s==='string'&&s.trim().length>0&&s.length<=1000&&!/[\x00-\x1f\x7f]/.test(s);
const validEmail=s=>required(s)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export function legalReadiness(profile){
 const p=profile??{},o=p.operator??{},contact=p.contact??{},privacy=p.privacy??{},business=p.business??{},approval=p.approval??{};
 const missing=[];
 for(const k of ['name','street','postal_code','city','country'])if(!required(o[k]))missing.push('operator.'+k);
 if(!['individual','registered_company'].includes(business.kind))missing.push('business.kind');
 if(business.kind==='registered_company')for(const k of ['legal_name','legal_form','representative','register','register_number'])if(!required(business[k]))missing.push('business.'+k);
 for(const k of ['tax_id_status','supervision_status'])if(!['not_applicable','provided'].includes(business[k]))missing.push('business.'+k);
 if(business.tax_id_status==='provided'&&!required(business.tax_id))missing.push('business.tax_id');
 if(business.supervision_status==='provided'&&!required(business.supervision))missing.push('business.supervision');
 if(!validEmail(contact.email))missing.push('contact.email');
 if(contact.routing!=='verified')missing.push('contact.routing_verified');
 if(!required(contact.routing_evidence))missing.push('contact.routing_evidence');
 if(!required(privacy.controller_contact))missing.push('privacy.controller_contact');
 if(!required(privacy.rights_contact)||!required(privacy.supervisory_authority))missing.push('privacy.rights_and_authority');
 if(!required(privacy.cookies_and_storage)||!required(privacy.transfers)||!required(privacy.automated_decisions)||!required(privacy.dpo_status)||!required(privacy.provision_requirements))missing.push('privacy.disclosures');
 if(!Array.isArray(privacy.processing)||!privacy.processing.length||privacy.processing.length>30||privacy.processing.some(r=>!['purpose','legal_basis','recipients','retention','data_categories'].every(k=>required(r[k]))))missing.push('privacy.processing_records');
 if(approval.legal_review!==true)missing.push('approval.legal_review');
 if(!required(approval.review_reference))missing.push('approval.review_reference');
 const legalMissing=[...missing],ownerMissing=[];
 if(approval.owner_hold!==false)ownerMissing.push('approval.owner_hold');
 if(approval.owner_release!==true)ownerMissing.push('approval.owner_release');
 missing.push(...ownerMissing);
 const milestone=p.milestone??{},recorded=milestone.first_receipt_status==='recorded'&&required(milestone.first_receipt_evidence_ref)&&required(milestone.first_receipt_date);
 return {status:missing.length?'BLOCKED':'READY_FOR_OWNER_REVIEWED_RELEASE',missing,legal_gate:{status:legalMissing.length?'BLOCKED':'STRUCTURALLY_READY',missing:legalMissing},owner_gate:{status:ownerMissing.length?'OWNER_HOLD':'OWNER_RELEASE_RECORDED',missing:ownerMissing,decoupled:true},business_milestone:{first_receipt:recorded?'OWNER_RECORDED':'NOT_RECORDED',action:recorded?'Review licensing, formal business steps and growth budget; never override legal/owner gates.':'Await lawful owner-recorded milestone; no financial operation.'},automatic_publication:false,scope:'Structural completeness only; not a legal compliance certification.'};
}
const show=(v)=>escapeHtml(required(v)?v:'[Noch einzutragen]');
const line=(label,v)=>`<dt>${escapeHtml(label)}</dt><dd>${show(v)}</dd>`;
const wrap=(title,body,state)=>`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'"><title>${escapeHtml(title)}</title><link rel="stylesheet" href="style.css"></head><body class="fox-shell"><main id="main"><h1>${escapeHtml(title)}</h1>${state.status==='BLOCKED'?'<p><strong>Entwurf · Veröffentlichung gesperrt</strong></p>':'<p>Freigabestand: Angaben vom Betreiber zu prüfen.</p>'}${body}</main></body></html>`;
export function renderLegal(profile={}){
 const state=legalReadiness(profile),o=profile.operator??{},b=profile.business??{},c=profile.contact??{},p=profile.privacy??{};
 const impressum=wrap('Impressum',`<dl>${line('Name / Betreiber',o.name)}${line('Anschrift',o.street)}${line('PLZ, Ort, Land',[o.postal_code,o.city,o.country].filter(required).join(' '))}${line('Unternehmen',b.legal_name)}${line('Rechtsform',b.legal_form)}${line('Vertretungsberechtigte Person',b.representative)}${line('Register',b.register)}${line('Registernummer',b.register_number)}${line('E-Mail',c.email)}${b.tax_id_status==='provided'?line('Umsatzsteuer-ID / Wirtschafts-ID',b.tax_id):''}${b.supervision_status==='provided'?line('Aufsichtsbehörde',b.supervision):''}</dl>`,state);
 const processing=Array.isArray(p.processing)?p.processing.slice(0,30).map(r=>`<section class="fox-card"><h2>${show(r.purpose)}</h2><dl>${line('Datenkategorien',r.data_categories)}${line('Rechtsgrundlage',r.legal_basis)}${line('Empfänger',r.recipients)}${line('Speicherdauer',r.retention)}</dl></section>`).join(''):'<p>[Konkrete Datenverarbeitungen, Zwecke, Rechtsgrundlagen, Empfänger und Speicherdauer einzutragen.]</p>';
 const privacy=wrap('Datenschutz',`<dl>${line('Verantwortlicher',o.name)}${line('Kontakt des Verantwortlichen',p.controller_contact)}${line('Datenschutzbeauftragter (Status/Kontakt)',p.dpo_status)}${line('Cookies / lokaler Speicher',p.cookies_and_storage)}${line('Drittlandübermittlungen',p.transfers)}${line('Automatisierte Entscheidungen',p.automated_decisions)}${line('Bereitstellung und Folgen',p.provision_requirements)}</dl>${processing}<h2>Betroffenenrechte</h2><p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch, Widerruf von Einwilligungen und Beschwerde können je nach Voraussetzungen geltend gemacht werden.</p><dl>${line('Kontakt für Rechte',p.rights_contact)}${line('Zuständige Aufsichtsbehörde',p.supervisory_authority)}</dl>`,state);
 const terms=wrap('AGB · Nutzungsrichtlinie',`<h2>Nutzung</h2><p>FOX unterstützt rechtmäßige, autorisierte Aufgaben und den Erhalt der Sicherheit und Funktionsfähigkeit. Kein unbefugter Zugriff, keine Umgehung von Freigaben, keine Identitätsvortäuschung und keine missbräuchliche Nutzung fremder Daten oder Dienste.</p><h2>Rechte und Erhalt</h2><p>Die bestehende AGPL-3.0-or-later des Quellcodes bleibt uneingeschränkt maßgeblich; diese Richtlinie beschränkt keine dadurch gewährten Rechte. Gesondert geschützte Kennzeichen, Stimmen, Originalmaterialien und vertrauliche, nicht lizenzierte Inhalte dürfen nicht ohne erforderliche Berechtigung kopiert oder als eigene ausgegeben werden.</p><h2>Dienstleistung und Schutz</h2><p>Der Betrieb muss rechtmäßige Nutzung, erforderliche Freigaben, Datenschutz, nachvollziehbare Sicherheitsprüfungen, Fehlerkorrektur und den verantwortungsvollen Erhalt des Systems unterstützen. Kommerzielle Angebote, konkrete Leistungen, Preise, Laufzeiten, Widerrufs- und Kündigungsinformationen sind separat vor verbindlicher Nutzung zu ergänzen. Unabdingbare Rechte bleiben unberührt.</p><p>Entwurf. Vor verbindlicher Verwendung individuell rechtlich prüfen und freigeben.</p>`,state);
 return {state,impressum,privacy,terms};
}
export async function readPrivateLegalProfile(path){if(!path)return {};return JSON.parse((await readOwnerFile(path,{max:100000,privateFile:true})).toString('utf8'));}
