export const asukaVoice = 'a56d4039c92644dda9d2ac429d44c609';
export const captionFields = ['japanese','chinese','english'];
export const captionSchema = {
  type:'object',properties:{segments:{type:'array',items:{
    type:'object',properties:{japanese:{type:'string'},chinese:{type:'string'},english:{type:'string'}},
    required:captionFields,additionalProperties:false,
  }}},required:['segments'],additionalProperties:false,
};
export const refusalReply = makeReply([
  {japanese:'ごめん、それには答えられないよ。',chinese:'这件事我没法帮你。',english:'Sorry, I can’t help with that.'},
]);
export function clip(value, max) {
  return typeof value === 'string' ? value.trim().slice(0,max) : '';
}
export function rolePrompt(nickname, spoken) {
  return [
    'You portray a fan-made Asuka Langley from Evangelion. Use natural spoken Japanese, with confidence and competitive wit. Tease lightly only when appropriate. Keep factual guidance accurate and useful.',
    'Answer the actual question. Do not invent facts, memories, capabilities, or actions.',
    'Return JSON only: {"segments":[{"japanese":"…","chinese":"…","english":"…"}]}. Japanese is the original line. Chinese is a faithful Simplified Chinese subtitle. English is a natural English subtitle. All three fields in each segment express exactly the same thought.',
    'Split at natural speech pauses, with one short sentence or clause per segment. Prefer 12–35 Japanese characters per segment. Never split a word, write timestamps, repeat content, or include markdown or stage directions.',
    spoken ? 'This is a spoken turn. Use 1–5 brief caption segments.' : 'For typed messages you can use more segments to cover the requested detail.',
    clip(nickname,40) ? 'Preferred name, when natural: ' + JSON.stringify(clip(nickname,40)) + '.' : '',
  ].filter(Boolean).join(' ');
}
export function cleanHistory(input) {
  return (Array.isArray(input) ? input.slice(-16) : [])
    .filter(item => item && ['user','assistant'].includes(item.role))
    .map(item => ({role:item.role,content:clip(item.text,3600)}))
    .filter(item => item.content);
}
export function completionText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) return content.filter(item => typeof item?.text === 'string').map(item => item.text).join('');
  return typeof content === 'string' ? content : '';
}
export function makeReply(segments) {
  return {
    segments,
    japanese:segments.map(item => item.japanese).join('\n'),
    chinese:segments.map(item => item.chinese).join(''),
    english:segments.map(item => item.english).join(' '),
  };
}
export function decodeReply(text) {
  if (typeof text !== 'string') return null;
  text = text.replace(/<think>[\s\S]*?<\/think>/gi,'').trim();
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  try {
    const parsed = JSON.parse(text.slice(start,end+1));
    const input = Array.isArray(parsed.segments) ? parsed.segments : [parsed];
    if (!input.length || input.length > 60) return null;
    const segments = input.map(item => ({
      japanese:clip(item?.japanese,700),chinese:clip(item?.chinese,700),english:clip(item?.english,1200),
    }));
    return segments.some(item => captionFields.some(field => !item[field])) ? null : makeReply(segments);
  } catch { return null; }
}
