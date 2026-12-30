import express from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const app=express();
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:15*1024*1024}});
const PORT=process.env.PORT||10000;
app.use(express.json({limit:'2mb'}));
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'WordFlow API',aiConfigured:Boolean(process.env.OPENAI_API_KEY||process.env.GEMINI_API_KEY),speechProvider:process.env.SPEECH_PROVIDER||'browser'}));

async function callOpenAI({action,text,context,tone}){
 const key=process.env.OPENAI_API_KEY;if(!key)throw new Error('OpenAI is not configured. Add OPENAI_API_KEY to the server environment, or configure Gemini.');
 const model=process.env.OPENAI_MODEL||'gpt-4o-mini';
 const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:'You are WordFlow, a careful document editor. Preserve the user’s meaning, facts, names, numbers and intent. Do not invent details. Return only the requested edited text, without commentary or markdown fences. If the user asks for suggestions, provide concise suggestions.'},{role:'user',content:`Writing assistance level: ${tone||'standard'}\nDocument context:\n${(context||'').slice(0,12000)}\n\nRequested action: ${action}\n\nText to work on:\n${text}`}],temperature:0.3}),signal:AbortSignal.timeout(60000)});
 const data=await response.json();if(!response.ok)throw new Error(data.error?.message||`OpenAI request failed (${response.status})`);return data.choices?.[0]?.message?.content?.trim()||'';
}
async function callGemini({action,text,context,tone}){
 const key=process.env.GEMINI_API_KEY;if(!key)throw new Error('Gemini is not configured. Add GEMINI_API_KEY to the server environment.');
 const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
 const prompt=`You are WordFlow, a careful document editor. Preserve meaning, facts, names, numbers and intent. Do not invent details. Return only the requested edited text, without commentary or markdown fences.\nWriting assistance level: ${tone||'standard'}\nDocument context:\n${(context||'').slice(0,12000)}\n\nRequested action: ${action}\n\nText to work on:\n${text}`;
 const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.3}}),signal:AbortSignal.timeout(60000)});
 const data=await response.json();if(!response.ok)throw new Error(data.error?.message||`Gemini request failed (${response.status})`);return data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim()||'';
}
app.post('/api/ai/edit',async(req,res)=>{
 try{const {action,text,context,tone}=req.body||{};if(typeof action!=='string'||typeof text!=='string'||!text.trim())return res.status(400).json({error:'An action and text are required.'});if(text.length>50000)return res.status(413).json({error:'Text is too long for one AI operation. Select a smaller section.'});const provider=(process.env.AI_PROVIDER||'auto').toLowerCase();let result;if(provider==='openai')result=await callOpenAI({action,text,context,tone});else if(provider==='gemini')result=await callGemini({action,text,context,tone});else if(process.env.OPENAI_API_KEY)result=await callOpenAI({action,text,context,tone});else if(process.env.GEMINI_API_KEY)result=await callGemini({action,text,context,tone});else return res.status(503).json({error:'AI is not connected yet. Add an OpenAI or Gemini API key to the Render environment.'});res.json({text:result,provider:provider==='auto'?(process.env.OPENAI_API_KEY?'openai':'gemini'):provider});}
 catch(e){console.error('AI edit error:',e);res.status(502).json({error:e.message||'AI request failed.'})}
});
app.post('/api/import/pdf',upload.single('file'),async(req,res)=>{try{if(!req.file)return res.status(400).json({error:'Choose a PDF file.'});const parsed=await pdfParse(req.file.buffer);if(!parsed.text?.trim())return res.status(422).json({error:'No selectable text was found. Scanned PDFs need OCR, which is not enabled in this build.'});res.json({text:parsed.text})}catch(e){console.error('PDF import error:',e);res.status(422).json({error:'Could not extract text from this PDF.'})}});
const __dirname=path.dirname(fileURLToPath(import.meta.url));const dist=path.resolve(__dirname,'../dist');
if(process.env.NODE_ENV==='production'){app.use(express.static(dist));app.get('*',(req,res)=>res.sendFile(path.join(dist,'index.html')))}
app.listen(PORT,()=>console.log(`WordFlow server listening on ${PORT}`));
