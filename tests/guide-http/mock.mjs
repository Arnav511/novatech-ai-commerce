// In-memory HTTP responses only. No passthrough, API key or remote server.
globalThis.guideFixture=async (url,init)=>{
  const items=JSON.parse(init.body).input;
  const call=JSON.parse(items[0].content);
  if (call?.args?.keywords?.includes("music")) return Response.json({error:{}},{status:503});
  if (String(url).endsWith("input_tokens")) return Response.json({object:"response.input_tokens",input_tokens:100});
  const fragment=call?.words && {kind:"add",position:null,relative:null,
    colour:call.words.includes("black")?"black":null,quantity:call.words.includes("two")?2:
      call.words.includes("one") && !call.words.includes("the")?1:null};
  const answer=items.length===1 && call && !fragment
    ? {type:"function_call",call_id:"call_test",name:call.name,arguments:JSON.stringify(call.args)}
    : {type:"message",role:"assistant",status:"completed",content:[{type:"output_text",
      text:items[2]?.output??JSON.stringify(fragment??{kind:"clarify",skus:[]})}]};
  return Response.json({object:"response",model:"gpt-5.4-mini-2026-03-17",status:"completed",output:[answer],
    usage:{input_tokens:100,output_tokens:20,total_tokens:120,input_tokens_details:{cached_tokens:0},
      output_tokens_details:{reasoning_tokens:0}}});
};
