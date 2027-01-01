let records=[], report=null;
const $=id=>document.getElementById(id);
const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=value=>value==null?'N/A':`${(value*100).toFixed(1)}%`;
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':'';}
function load(data){if(!Array.isArray(data)||!data.length||data.length>100)throw Error('Provide a JSON array of 1-100 records.');records=data;$('dataset').textContent=`${data.length} questions ready`;$('run').disabled=false;$('results').hidden=true;report=null;status('Dataset loaded. Ready to evaluate.');}
async function responseJSON(response){let data=await response.json();if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:JSON.stringify(data.detail));return data;}
$('sample').onclick=async()=>{try{load(await responseJSON(await fetch('/api/sample')));}catch(e){status(e.message,true);}};
$('file').onchange=async event=>{try{const file=event.target.files[0];if(!file)return;if(file.size>5*1024*1024)throw Error('File exceeds 5 MB.');load(JSON.parse(await file.text()));}catch(e){records=[];$('run').disabled=true;$('dataset').textContent='No valid dataset';$('results').hidden=true;status(e.message,true);}};
$('run').onclick=async()=>{const threshold=Number($('threshold').value);if(!Number.isFinite(threshold)||threshold<0||threshold>1){status('Threshold must be between 0 and 1.',true);return;}$('run').disabled=true;$('sample').disabled=true;$('file').disabled=true;status('Evaluation in progress. LLM judge runs may take several minutes');try{report=await responseJSON(await fetch('/api/evaluate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({records,threshold,k:Number(document.getElementById("cutoff").value),judge:$('judge').checked})}));renderOverview();$('results').hidden=false;renderRows();status(`Evaluated ${report.rows.length} questions. ${report.judge_enabled?'DeepEval assessments included; inspect individual errors below.':'Retrieval-only run; enable DeepEval judge for answer assessments.'}`);}catch(e){status(e.message,true);}finally{$('run').disabled=false;$('sample').disabled=false;$('file').disabled=false;}};
$('search').oninput=renderRows;
$('export').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='rag-evaluation.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

