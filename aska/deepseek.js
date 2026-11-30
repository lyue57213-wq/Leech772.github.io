import {completionText,decodeReply} from './protocol.js';

const endpoint = 'https://api.deepseek.com/chat/completions';

export async function deepseekDialogue({key,model,history,system,spoken,test}) {
  let response;
  try {
    response = await fetch(endpoint,{
      method:'POST',
      credentials:'omit',
      redirect:'error',
      signal:AbortSignal.timeout(55000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({
        model,
        messages:[
          {role:'system',content:test ? 'Reply with a short acknowledgment.' : system},
          ...(test ? [{role:'user',content:'Reply with one word: OK.'}] : history),
        ],
        max_tokens:test ? 24 : spoken ? 720 : 3200,
        thinking:{type:'disabled'},
        ...(!test ? {response_format:{type:'json_object'}} : {}),
      }),
    });
  } catch (error) {
    if (error?.name==='TimeoutError' || error?.name==='AbortError') {
      throw new Error('DeepSeek 官方 API 响应超时，请稍后重试。');
    }
    throw new Error('这台设备当前连不上 api.deepseek.com。请检查网络，或在 Safari 直接打开通话室再试。');
  }
  if (!response.ok) {
    const messages = {
      400:'DeepSeek 未接受请求参数。请确认模型 ID，默认可用 deepseek-flash。',
      401:'DeepSeek 没有接受这把密钥。请使用 DeepSeek 开放平台创建的 API 密钥。',
      402:'DeepSeek API 余额不足。请检查 DeepSeek 开放平台的 API 余额。',
      403:'DeepSeek 拒绝了调用。请检查 API 权限或当前网络。',
      404:'这个 DeepSeek 模型或接口不可用，请试 deepseek-flash。',
      422:'DeepSeek 未接受这次请求的参数，请核对模型 ID。',
      429:'DeepSeek API 暂时限流，请稍后重试。',
      503:'DeepSeek 当前繁忙，请稍后重试。',
    };
    throw new Error(messages[response.status] || 'DeepSeek API 返回 HTTP '+response.status+'。');
  }
  const data = await response.json().catch(() => null);
  const output = completionText(data);
  if (test && output.trim()) return {ok:true};
  const reply = decodeReply(output);
  if (!reply) throw new Error('DeepSeek 已连通，但没有返回完整的日中英字幕。请重试。');
  return reply;
}
