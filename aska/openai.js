import {captionSchema, clip, completionText, decodeReply, refusalReply} from './protocol.js';

export class OpenAIError extends Error {
  constructor(message,{status=0,code='',param='',wait=0,help=''}={}) {
    super(message);
    this.status = status;
    this.code = code;
    this.param = param;
    this.wait = wait;
    this.help = help;
  }
}
const base = 'https://api.openai.com/v1';
const textModel = /^(?:ft:)?(?:gpt-|o[1-9](?:-|$)|chatgpt-|davinci|babbage)/i;
const specialist = /(?:^|[-:])(?:audio|tts|transcribe|realtime|live|image|codex|cyber|search|embedding|moderation|whisper)(?:[-:]|$)/i;

export function availableChatModels(data, today = new Date().toISOString().slice(0,10)) {
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.filter(item => typeof item?.id === 'string' && textModel.test(item.id) && !specialist.test(item.id) && (!item.shutdown_date || item.shutdown_date > today))
    .map(({id,created}) => ({id,created:Number.isFinite(created) ? created : 0}));
}
const billingCodes = new Set(['insufficient_quota','billing_hard_limit_reached','credit_balance_exhausted','usage_limit_exceeded','organization_usage_limit_exceeded','organization_spend_limit_exceeded','project_spend_limit_exceeded','billing_not_active']);
const rateCodes = new Set(['rate_limit_exceeded','slow_down','requests','tokens']);
function durationSeconds(value) {
  if (!value || !/^(?:\d+(?:\.\d+)?(?:ms|s|m|h|d))+$/.test(value)) return 0;
  const units = {ms:0.001,s:1,m:60,h:3600,d:86400};
  return [...value.matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h|d)/g)].reduce((sum,item) => sum+Number(item[1])*units[item[2]],0);
}
function retrySeconds(headers,message,axis) {
  const after = headers.get('Retry-After');
  const fromAfter = !after ? 0 : /^\d+(?:\.\d+)?$/.test(after) ? Number(after) : (Date.parse(after)-Date.now())/1000;
  const fromMessage = typeof message === 'string' ? durationSeconds(message.match(/(?:try again in|retry after)\s+((?:\d+(?:\.\d+)?(?:ms|s|m|h|d))+)/i)?.[1]?.toLowerCase()) : 0;
  const reset = axis ? durationSeconds(headers.get('x-ratelimit-reset-'+axis)) : 0;
  const values = [fromAfter,Number(headers.get('retry-after-ms'))/1000,reset,fromMessage].filter(Number.isFinite);
  return Math.ceil(Math.max(0,...values));
}
export function classifyOpenAIError(status,detail,route,headers) {
  const code = typeof detail?.code === 'string' ? detail.code : '';
  const type = typeof detail?.type === 'string' ? detail.type : '';
  const param = typeof detail?.param === 'string' ? detail.param : '';
  const metadata = {status,code,param};
  const error = (message,extra={}) => new OpenAIError(message,{...metadata,...extra});
  if (status === 401) return error('OpenAI 没有接受这把 API 密钥。请检查它是否完整、仍有效。');
  if (code === 'unsupported_country_region_territory') return error('OpenAI API 在当前网络所在地区不可用。');
  if (billingCodes.has(code) || billingCodes.has(type) || status === 402) {
    return error('OpenAI API 余额不足或达到了项目用量上限。请查看 API 账单和项目限额。',{help:'billing'});
  }
  if (status === 429 || (status === 503 && ['server_is_overloaded','server_overloaded'].includes(code))) {
    const axis = type === 'tokens' || code === 'tokens' ? 'tokens' : type === 'requests' || code === 'requests' ? 'requests' : '';
    const wait = retrySeconds(headers,detail?.message,axis);
    if (status === 503) return error('这个模型暂时繁忙，请稍后重试。',{wait});
    if (axis || rateCodes.has(code) || type === 'rate_limit_error' || wait) {
      const reason = axis === 'tokens' ? '短时间内达到了模型的 Token 限额。' : axis === 'requests' ? '短时间内达到了模型的请求次数上限。' : '暂时达到了 OpenAI API 请求上限。';
      return error(reason+(wait ? ' 可在 '+wait+' 秒后重试。' : ' 请稍后重试。'),{wait,help:'limits'});
    }
    return error('OpenAI API 返回 429。请查看该项目的 API 余额和使用限额。',{help:'both'});
  }
  if (code === 'model_not_found' || status === 404) return error('当前 API 项目无法使用这个模型。它可能已下线，或需要开通权限。');
  if (status === 403) return error(route === '/models' ? '这把 API 密钥缺少读取模型列表权限。可手动填写模型 ID 并验证。' : 'OpenAI 拒绝了这个调用。请检查密钥的接口权限、项目和模型访问权限。');
  if (status === 400 || status === 422) return error('这个模型未接受该调用方式。请核对模型 ID，或从可用列表选择另一款。');
  if (status >= 500) return error('OpenAI API 暂时返回服务器错误（HTTP '+status+'）。');
  return error('OpenAI API 返回 HTTP '+status+'。');
}
export async function openaiRequest(path,key,body) {
  let response;
  try {
    response = await fetch(base+path,{
      method:body === undefined ? 'GET' : 'POST',
      redirect:'error',
      credentials:'omit',
      signal:AbortSignal.timeout(60000),
      headers:{Authorization:'Bearer '+key,...(body !== undefined && !(body instanceof FormData) ? {'Content-Type':'application/json'} : {})},
      body:body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') throw new OpenAIError('连接 OpenAI 超时，请重试。');
    throw new OpenAIError('手机当前网络连不上 OpenAI API。请检查网络，或先切换其他 AI 服务商。');
  }
  if (response.ok) return response;
  const detail = (await response.json().catch(() => null))?.error;
  throw classifyOpenAIError(response.status,detail,path,response.headers);
}
function wantsLegacyCompletion(model) {
  return /^(?:(?:text-)?(?:davinci|babbage)(?:-|$)|gpt-3\.5-turbo-instruct|gpt-4(?:o|-\d+)?-completions)/.test(model);
}
function wantsChatCompletion(model) {
  return /^(?:gpt-[34](?:[.o-]|$)|chatgpt-|o1-(?:mini|preview))/.test(model);
}
function mayChangeInterface(error) {
  return [400,404,422].includes(error.status) && !['model_not_found','insufficient_quota','billing_hard_limit_reached','context_length_exceeded'].includes(error.code);
}
export async function openaiDialogue(key, model, system, input, spoken, test) {
  const baseModel = model.startsWith('ft:') ? model.split(':')[1] || model : model;
  const higherEffort = /^(gpt-(?:6|5\.[5-9])|o[1-9])/.test(baseModel);
  const max = test ? (higherEffort ? 720 : 96) : spoken ? (higherEffort ? 1600 : 620) : 3500;
  const testing = [{role:'user',content:'Reply with one word: OK.'}];
  const messages = test ? testing : input;
  const instructions = test ? 'Respond with a short acknowledgment.' : system;
  async function responses(useSchema = true) {
    const effort = /^gpt-5\.4(?:-|$)/.test(baseModel) ? 'none' : /^gpt-(6(?:[.-]|$)|5\.(?:[5-9]|\d{2,})(?:[.-]|$))/.test(baseModel) && !/-pro(?:-|$)/.test(baseModel) ? 'low' : undefined;
    const res = await openaiRequest('/responses',key,{
      model,store:false,input:messages,instructions,max_output_tokens:max,
      ...(effort ? {reasoning:{effort}} : {}),
      ...(!test && useSchema ? {text:{format:{type:'json_schema',name:'caption_reply',strict:true,schema:captionSchema}}} : {}),
    });
    const data = await res.json();
    const parts = (data.output || []).flatMap(item => item.content || []);
    if (parts.some(part => part.type === 'refusal')) return refusalReply;
    if (data.status === 'incomplete' && data.incomplete_details?.reason === 'max_output_tokens') {
      throw new OpenAIError('这个模型在输出上限内没有生成完整回复。请缩短问题，或换用更快的模型。');
    }
    return parts.filter(part => part.type === 'output_text').map(part => part.text).join('');
  }
  async function chat(tokenField = 'max_completion_tokens') {
    const systemRole = /^o1-(?:mini|preview)/.test(baseModel) ? 'user' : 'system';
    const res = await openaiRequest('/chat/completions',key,{
      model,messages:[{role:systemRole,content:instructions},...messages],
      [tokenField]:max,
    });
    const data = await res.json();
    if (data.choices?.[0]?.message?.refusal) return refusalReply;
    return completionText(data);
  }
  async function compatibleChat() {
    try { return await chat(); }
    catch (error) {
      if (!mayChangeInterface(error) || error.param !== 'max_completion_tokens') throw error;
      return chat('max_tokens');
    }
  }
  let output;
  if (wantsLegacyCompletion(baseModel)) {
    const res = await openaiRequest('/completions',key,{
      model,prompt:instructions+'\n'+messages.map(item => (item.role === 'user' ? 'User: ' : 'Assistant: ')+item.content).join('\n')+'\nAssistant:',
      max_tokens:max,
    });
    output = (await res.json()).choices?.[0]?.text;
  } else if (wantsChatCompletion(baseModel)) {
    try { output = await compatibleChat(); }
    catch (error) {
      if (!mayChangeInterface(error)) throw error;
      output = await responses(false);
    }
  } else {
    try { output = await responses(); }
    catch (error) {
      if (!mayChangeInterface(error)) throw error;
      output = !test && (error.param.startsWith('text.') || error.param === 'text') ? await responses(false) : await compatibleChat();
    }
  }
  if (test && (output === refusalReply || clip(output,2000))) return {ok:true};
  const decoded = output === refusalReply ? refusalReply : decodeReply(output);
  if (!decoded) throw new OpenAIError('模型已连通，但这次没有返回完整的日中英字幕。请重试或切换模型。');
  return decoded;
}

export async function openaiSpeech(key,text) {
  return openaiRequest('/audio/speech',key,{
    model:'gpt-4o-mini-tts',voice:'nova',input:clip(text,3000),response_format:'mp3',
    instructions:'Speak natural Japanese in a bright and confident tone, with crisp consonants, brisk pacing and playful expression when appropriate.',
  });
}
export async function openaiTranscribe(key,audio) {
  const file = audio.get('audio');
  const payload = new FormData();
  payload.append('file',file);
  payload.append('model','gpt-transcribe');
  payload.append('languages[]','zh');
  const data = await (await openaiRequest('/audio/transcriptions',key,payload)).json();
  const text = clip(data.text,1600);
  if (!text) throw new OpenAIError('这次没有听清，请再说一次。');
  return {text};
}
