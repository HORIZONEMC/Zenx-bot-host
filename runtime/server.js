import express from 'express';
const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'32kb'}));
const PORT=process.env.PORT||3000;
const API_KEY=process.env.ZENX_RUNTIME_KEY;
app.get('/',(_req,res)=>res.json({service:'ZENX Bot Host Runtime',status:'online',mode:'prototype'}));
app.get('/health',(_req,res)=>res.json({ok:true,service:'zenx-runtime'}));
app.get('/api/status',(req,res)=>{
 if(!API_KEY||req.get('authorization')!==`Bearer ${API_KEY}`)return res.status(401).json({error:'Unauthorized'});
 res.json({runtime:'ready',botExecution:'not_connected'});
});
app.listen(PORT,'0.0.0.0',()=>console.log(`ZENX runtime listening on ${PORT}`));
