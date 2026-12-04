// Integração Jira Service Desk, usando exclusivamente configuração do servidor.
const {JIRA_HOST,JIRA_EMAIL,JIRA_API_TOKEN,JIRA_PROJECT_KEY,JIRA_DEFAULT_ISSUE_TYPE_ID}=process.env;
function isValidEmail(email){return typeof email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());}
async function createTicket(req,res){
 try{
  const {summary,description,email}=req.body||{};
  if(typeof summary!=='string'||!summary.trim()||summary.length>255||!isValidEmail(email)||email.length>254||description!=null&&(typeof description!=='string'||description.length>10000))return res.status(400).json({message:'Informe título, e-mail válido e descrição de até 10 mil caracteres.'});
  if(!JIRA_HOST||!JIRA_EMAIL||!JIRA_API_TOKEN||!JIRA_PROJECT_KEY)return res.status(503).json({message:'Integração Jira não configurada.'});
  const host=new URL(JIRA_HOST);if(host.protocol!=='https:')throw Error('JIRA_HOST precisa usar HTTPS.');
  const authHeader=`Basic ${Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64')}`;
  const cleanEmail=email.trim().toLowerCase();const cleanDescription=description?.trim()||'Sem descrição adicional.';
  const paragraph=(text)=>({type:'paragraph',content:[{type:'text',text}]});
  const payload={fields:{project:{key:JIRA_PROJECT_KEY},summary:summary.trim(),issuetype:JIRA_DEFAULT_ISSUE_TYPE_ID?{id:String(JIRA_DEFAULT_ISSUE_TYPE_ID)}:{name:'Solicitação de serviço'},description:{type:'doc',version:1,content:[paragraph('Solicitante: '+cleanEmail),paragraph('Descrição do chamado:'),paragraph(cleanDescription)]}}};
  const response=await fetch(new URL('/rest/api/3/issue',host),{method:'POST',headers:{Authorization:authHeader,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  const data=await response.json();if(!response.ok)return res.status(502).json({message:'O Jira recusou a solicitação. Confira a configuração do serviço.'});
  return res.status(201).json({success:true,message:'Ticket criado com sucesso!',ticket:{id:data.id,key:data.key,reporterEmail:cleanEmail,url:new URL('/browse/'+data.key,host).href}});
 }catch(e){console.error('Falha no Jira:',e.message);return res.status(500).json({message:'Falha interna ao processar a criação do ticket.'});}
}
module.exports={createTicket};
