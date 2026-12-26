// AI is deliberately non-blocking for ball delivery. The deterministic fallback is always available.
async function askOpenRouter(prompt, maxTokens=120) {
  if (!process.env.OPENROUTER_API_KEY) return null;
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', { method:'POST', headers:{'Authorization':`Bearer ${process.env.OPENROUTER_API_KEY}`,'Content-Type':'application/json','HTTP-Referer':process.env.CLIENT_ORIGIN || 'http://localhost:3000','X-Title':'Krikbuzz Live'}, body:JSON.stringify({model:process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001',messages:[{role:'user',content:prompt}],temperature:0.2,max_tokens:maxTokens}) });
    if (!response.ok) return null;
    const data=await response.json(); return data.choices?.[0]?.message?.content?.trim() || null;
  } catch { return null; }
}
function fallbackCommentary(b) {
  const result = b.wicket ? `WICKET! ${b.batter} is dismissed. ${b.runs} run(s) from the delivery.` : b.runs===6 ? `SIX! ${b.batter} launches it over the boundary.` : b.runs===4 ? `FOUR! ${b.batter} finds the boundary.` : b.runs===0 ? `${b.batter} is kept quiet. A dot ball.` : `${b.batter} takes ${b.runs} run(s).`;
  return `${result} (Over ${b.over}.${b.ball})`;
}
async function makeCommentary(ball) {
  const prompt=`Write one short, factual cricket commentary line using ONLY these facts. Do not add any other event or statistic. Facts: ${JSON.stringify({over:ball.over,ball:ball.ball,batter:ball.batter,runs:ball.runs,wicket:ball.wicket,extraType:ball.extraType})}`;
  return (await askOpenRouter(prompt,70)) || fallbackCommentary(ball);
}
async function moderate(text) {
  // Fast deterministic guardrail first; optional model moderation is additive, never the sole control.
  const blocked=[/\b(kill yourself|go die)\b/i,/\b(n[i1]gg[ae]r)\b/i,/\b(fuck you|motherfucker)\b/i,/\b(threaten to kill)\b/i];
  if (blocked.some(r=>r.test(text))) return false;
  const answer=await askOpenRouter(`Classify this cricket fan chat message for targeted hate, threats, or severe abuse. Reply ONLY BLOCK or ALLOW. Message: ${text}`,8);
  return !answer || !/^\s*BLOCK\b/i.test(answer);
}
module.exports={makeCommentary,moderate};
