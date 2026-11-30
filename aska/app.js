import {deepseekDialogue} from './deepseek.js';
import {availableChatModels, openaiDialogue, openaiRequest, openaiSpeech, openaiTranscribe} from './openai.js';
import {createCaptionPlayer, cueStarts, sampleCues, voicePreviewCue} from './captions.js';
import {asukaVoice, cleanHistory, completionText, decodeReply, rolePrompt} from './protocol.js';

const byId = id => document.getElementById(id);
const status = byId('status'), record = byId('record'), signal = document.querySelector('.signal');
const settings = byId('settings'), message = byId('message'), messages = byId('messages');
const historyKey = 'aska.phone.history.v1';
const initialStatus = '点麦克风说中文，日语回复配三语字幕';
const captionRoot = byId('captions');
const captions = createCaptionPlayer(captionRoot);
const catalog = await fetch('./providers.json').then(res => res.json()).catch(() => null);
const connections = new Map();
const voiceKeys = {};
let profile = null, preferredProvider = 'deepseek', nickname = '', history = [];
let voice = {source:'', asr:'auto', reference:asukaVoice};
let recognition, samplePlayer;
let modelsForKey = [], listingRevision = 0, listing = false, validating = false, retryUntil = 0, retryTimer;
let working = false, pendingMic = false, recorder, stream, timer;
let audioContext, audioNode, speechToken = 0;
let deviceSpeech = [];
const responseCache = new Map();
const pendingAudio = new Map();
try {
  const saved = JSON.parse(localStorage.getItem(historyKey) || '[]');
  if (Array.isArray(saved)) history = saved.filter(entry => entry && typeof entry.text === 'string' && ['user','assistant'].includes(entry.role)).slice(-80);
  nickname = localStorage.getItem('aska.nickname') || '';
  preferredProvider = localStorage.getItem('aska.provider') || 'deepseek';
  const savedVoice = JSON.parse(localStorage.getItem('aska.voice') || 'null');
  if (savedVoice && ['openai','device'].includes(savedVoice.source)) voice = {...voice, ...savedVoice};
} catch {}
function setStatus(text) { status.textContent = text; }
function updateControls() {
  const recording = recorder?.state === 'recording' || Boolean(recognition);
  record.disabled = working || pendingMic;
  byId('open-settings').disabled = working || pendingMic || recording;
  byId('open-voice').disabled = working || pendingMic || recording;
  byId('send').disabled = working || pendingMic || recording;
  byId('clear').disabled = working || pendingMic || recording || history.length === 0;
  record.setAttribute('aria-pressed', String(recording));
  record.setAttribute('aria-label', recording ? '结束录音并发送' : '开始录音');
  signal.classList.toggle('active', Boolean(recording || captions.playing));
}
function tab(name) {
  const chat = name === 'chat';
  byId('settings-form').hidden = !chat;
  byId('voice-form').hidden = chat;
  byId('chat-tab').setAttribute('aria-pressed',String(chat));
  byId('voice-tab').setAttribute('aria-pressed',String(!chat));
}
function syncProvider() {
  if (!catalog) return;
  const id = byId('provider').value;
  const config = catalog[id];
  modelsForKey = [];
  listingRevision++;
  byId('model-tools').hidden = id !== 'openai';
  byId('model-picker').hidden = true;
  listing = false;
  byId('key-help').textContent = id === 'openai'
    ? 'OpenAI 密钥只在当前页面会话中保留，请求直连官方 API。读取列表不生成内容，验证可能产生少量 API 费用。'
    : id==='deepseek' ? '在手机上直连 DeepSeek 官方 API。请使用 DeepSeek 平台的密钥。验证会发出一条简短请求。'
      : '密钥只在当前页面会话中保留。验证会发出一条简短的测试请求，可能产生 API 费用。';
  const saved = connections.get(id);
  byId('endpoint-row').hidden = id !== 'custom';
  byId('endpoint').required = id === 'custom';
  byId('endpoint').value = saved?.base || '';
  byId('api-key').value = '';
  byId('api-key').placeholder = saved?.key ? '已连接，留空沿用' : id === 'custom' ? '如接口需要鉴权，请填写' : '输入 API 密钥';
  byId('model').value = saved?.model || config.default;
  byId('model').placeholder = id === 'doubao' ? '控制台模型 ID 或推理接入点' : '服务商分配的模型 ID';
  const keys = byId('keys-link');
  keys.hidden = !config.keys;
  if (config.keys) keys.href = config.keys;
  resetConnectionFeedback();
}
function keyFor(source) { return voiceKeys[source] || connections.get(source)?.key || ''; }
function outputSource() { return voice.source || (keyFor('openai') ? 'openai' : 'device'); }
function recognitionSource() {
  return voice.asr === 'auto' ? (keyFor('openai') ? 'openai' : keyFor('fish') ? 'fish' : keyFor('groq') ? 'groq' : 'device') : voice.asr;
}
function syncVoiceFields() {
  const source = byId('voice-source').value;
  const asr = byId('asr-source').value;
  byId('fish-row').hidden = source !== 'fish' && asr !== 'fish';
  byId('fish-reference-row').hidden = source !== 'fish';
  byId('openai-voice-row').hidden = source !== 'openai' && !['auto','openai'].includes(asr);
  byId('groq-voice-row').hidden = !['auto','groq'].includes(asr);
}
function updateVoiceLabel() {
  const source = outputSource();
  byId('open-voice').textContent = source === 'fish' ? (keyFor('fish') ? '明日香日配风格' : '明日香声线 · 待连接') : source === 'openai' ? '明快日语声线' : '日语声线设置';
}
function showSettings(name = 'chat') {
  if (!catalog) { setStatus('暂时无法读取服务商列表，请刷新页面。'); return; }
  if (!settings.open) {
    byId('provider').value = Object.hasOwn(catalog, preferredProvider) ? preferredProvider : 'openai';
    syncProvider();
    byId('nickname').value = nickname;
    byId('voice-source').value = voice.source || 'device';
    byId('asr-source').value = voice.asr;
    byId('voice-reference').value = voice.reference;
    for (const id of ['fish-key','openai-voice-key','groq-voice-key']) byId(id).value = '';
    byId('fish-key').placeholder = keyFor('fish') ? '已连接，留空沿用' : '输入 Fish Audio 密钥';
    byId('voice-status').textContent = '';
    syncVoiceFields();
    settings.showModal();
  }
  tab(name);
}
function saveHistory() {
  history = history.slice(-80);
  try { localStorage.setItem(historyKey, JSON.stringify(history)); } catch {}
}
function render() {
  messages.replaceChildren();
  byId('empty').hidden = history.length > 0;
  for (const entry of history) {
    const bubble = document.createElement('article');
    bubble.className = 'bubble ' + entry.role;
    const text = document.createElement('p');
    text.textContent = entry.text;
    bubble.append(text);
    if (entry.role === 'assistant' && typeof entry.japanese === 'string') {
      for (const [lang,value] of [['ja',entry.japanese],['en',entry.english]]) {
        if (!value) continue;
        const translated = document.createElement('div');
        translated.className = 'message-translation';
        const tag = document.createElement('span');
        tag.textContent = lang.toUpperCase();
        tag.setAttribute('aria-hidden','true');
        const line = document.createElement('p');
        line.lang = lang;
        line.textContent = value;
        translated.append(tag,line);
        bubble.append(translated);
      }
      const replay = document.createElement('button');
      replay.type = 'button';
      replay.className = 'replay';
      replay.textContent = '播放语音';
      replay.addEventListener('click', () => {
        unlockAudio();
        playReply(entry.segments?.length ? entry.segments : [{japanese:entry.japanese,chinese:entry.text,english:entry.english || ''}]);
      });
      bubble.append(replay);
    }
    messages.append(bubble);
  }
  updateControls();
}
async function api() {
  throw new Error('此版本支持浏览器直连。请选 DeepSeek、OpenAI 或兼容的自定义服务。');
}
function endpoint(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('请填写有效的 HTTPS Base URL。'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.origin === location.origin) throw new Error('请填写服务商的 HTTPS Base URL。');
  return url.href.replace(/\/+$/,'').replace(/\/chat\/completions$/,'');
}
async function modelRequest(config, path, history, spoken, preferredName) {
  if (config.provider === 'openai') {
    return openaiDialogue(config.key,config.model,rolePrompt(preferredName,spoken),cleanHistory(history),spoken,path === 'connect');
  }
  if (config.provider==='deepseek') {
    return deepseekDialogue({
      key:config.key,model:config.model,history:cleanHistory(history),
      system:rolePrompt(preferredName,spoken),spoken,test:path==='connect',
    });
  }
  if (config.provider !== 'custom') {
    const response = await api(path,{provider:config.provider,model:config.model,history,spoken,nickname:preferredName},config.key);
    return response.json();
  }
  const testing = path === 'connect';
  const input = testing ? [{role:'user',content:'Reply with one word: OK.'}] : cleanHistory(history);
  let response;
  try {
    response = await fetch(config.base + '/chat/completions',{
      method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(55000),
      headers:{'Content-Type':'application/json',...(config.key ? {Authorization:'Bearer '+config.key} : {})},
      body:JSON.stringify({model:config.model,max_tokens:spoken || path === 'connect' ? 900 : 2400,messages:[{role:'system',content:testing ? 'Respond with a short acknowledgment.' : rolePrompt(preferredName,spoken)},...input]}),
    });
  } catch { throw new Error('无法访问自定义接口。请检查 HTTPS 地址、跨域 CORS 设置和网络。'); }
  if (!response.ok) throw new Error('自定义接口返回 HTTP ' + response.status + '，请检查模型、密钥和权限。');
  const output = completionText(await response.json());
  if (testing && output.trim()) return {ok:true};
  const data = decodeReply(output);
  if (!data) throw new Error('自定义模型没有返回完整的日中英字幕。');
  return data;
}
function unlockAudio() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context && !audioContext) audioContext = new Context();
    if (audioContext?.state !== 'running') audioContext?.resume().catch(() => {});
  } catch {}
}
function stopSound(keepCaption = false) {
  speechToken++;
  if (audioNode) { try { audioNode.stop(); } catch {} }
  audioNode = undefined;
  samplePlayer?.pause();
  window.speechSynthesis?.cancel();
  deviceSpeech = [];
  if (keepCaption) captions.finish('已停止');
  else captions.hide();
  updateControls();
}
function endCaptions() {
  captions.finish();
  updateControls();
}
function beginCaptions(cues,label) {
  if (settings.open && !byId('voice-form').hidden) byId('voice-form').append(captionRoot);
  else document.querySelector('.controls').prepend(captionRoot);
  captions.start(cues,label);
  updateControls();
  if (settings.open) captionRoot.scrollIntoView({block:'nearest'});
}
function deviceVoice(cues,report) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    report('当前设备无法使用系统日语朗读。');
    return;
  }
  const token = speechToken;
  const japaneseVoice = speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith('ja'));
  deviceSpeech = cues.map((cue,index) => {
    const speech = new SpeechSynthesisUtterance(cue.japanese);
    speech.lang = 'ja-JP';
    if (japaneseVoice) speech.voice = japaneseVoice;
    speech.rate = 0.95;
    speech.onstart = () => {
      if (token !== speechToken) return;
      if (index===0) beginCaptions(cues,'正在播放');
      else captions.segment(cues,index);
    };
    speech.onend = () => {
      if (token !== speechToken || index!==cues.length-1) return;
      deviceSpeech = [];
      endCaptions();
      report(report === setStatus ? initialStatus : '试听结束');
    };
    speech.onerror = event => {
      if (token !== speechToken || ['interrupted','canceled'].includes(event.error)) return;
      stopSound();
      report('系统日语朗读未能启动。');
    };
    return speech;
  });
  report('正在使用系统日语朗读…');
  for (const speech of deviceSpeech) speechSynthesis.speak(speech);
}
async function getSpokenAudio(cacheKey,source,key,text,reference) {
  if (responseCache.has(cacheKey)) return responseCache.get(cacheKey);
  if (pendingAudio.has(cacheKey)) return pendingAudio.get(cacheKey);
  const request = (async () => {
    const response = source==='openai' ? await openaiSpeech(key,text) : await api('speech',{source,text,reference},key);
    const buffer = await response.arrayBuffer();
    if (responseCache.size>=12) responseCache.delete(responseCache.keys().next().value);
    responseCache.set(cacheKey,buffer);
    return buffer;
  })();
  pendingAudio.set(cacheKey,request);
  try { return await request; }
  finally { pendingAudio.delete(cacheKey); }
}
async function playReply(cues,selected = null,report = setStatus) {
  if (working || pendingMic || recognition || recorder?.state === 'recording' || !cues.length) return;
  const source = selected?.source || outputSource();
  stopSound();
  if (source === 'device') { deviceVoice(cues,report); return; }
  const key = selected?.key || keyFor(source);
  if (!key) { report('请在语音设置中填写 '+(source === 'fish' ? 'Fish Audio' : 'OpenAI')+' API 密钥。'); return; }
  const token = speechToken;
  const reference = selected?.reference || voice.reference;
  const text = cues.map(cue => cue.japanese).join('\n');
  if (text.length>3000) { report('这条回复太长，当前云语音一次最多朗读 3000 字。'); return; }
  const cacheKey = source+'/'+reference+'/'+text;
  report('正在合成日语语音…');
  try {
    const buffer = await getSpokenAudio(cacheKey,source,key,text,reference);
    if (speechToken!==token) return;
    if (!audioContext || audioContext.state!=='running') throw new Error('音频播放没有激活，请再点一次播放。');
    const decoded = await audioContext.decodeAudioData(buffer.slice(0));
    if (speechToken!==token) return;
    const starts = cueStarts(cues,decoded.duration,decoded);
    const node = audioContext.createBufferSource();
    node.buffer = decoded;
    node.connect(audioContext.destination);
    node.onended = () => {
      if (audioNode!==node) return;
      audioNode = undefined;
      endCaptions();
      report(report===setStatus ? initialStatus : '试听结束');
    };
    audioNode = node;
    const origin = audioContext.currentTime;
    node.start(origin);
    beginCaptions(cues,'正在播放');
    captions.sync(cues,starts,() => audioContext.currentTime-origin,() => decoded.duration);
    report('明日香正在说话…');
  } catch (error) {
    if (speechToken===token) report(error.message || '音频未能播放，请重试。');
  }
}
async function send(text, spoken) {
  stopSound();
  working = true;
  const entry = {role:'user', text};
  history.push(entry);
  render();
  setStatus('明日香正在回复…');
  let data;
  try {
    const context = history.slice(-16).map(item => ({
      role:item.role,
      text:item.role === 'assistant' ? item.japanese + '\n' + item.text : item.text,
    }));
    data = await modelRequest(profile,'reply',context,spoken,nickname);
    history.push({role:'assistant',text:data.chinese,japanese:data.japanese,english:data.english,segments:data.segments});
    saveHistory();
    setStatus(initialStatus);
  } catch (error) {
    history.pop();
    message.value = text;
    setStatus(error.message);
  } finally {
    working = false;
    render();
    messages.lastElementChild?.scrollIntoView({block:'nearest'});
  }
  if (spoken && data) playReply(data.segments);
}
function releaseMic() {
  clearTimeout(timer);
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  recorder = undefined;
}
function endRecording(current) {
  working = true;
  current.stop();
  updateControls();
}
function captureDevice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setStatus('这个浏览器无法使用免密钥语音识别。可在语音设置中选 OpenAI 或 Groq。');
    return;
  }
  stopSound();
  const active = new SpeechRecognition();
  let transcript = '', failure = '';
  active.lang = 'zh-CN';
  active.interimResults = true;
  active.continuous = true;
  active.onresult = event => {
    transcript = Array.from(event.results).map(item => item[0].transcript).join('').trim();
  };
  active.onerror = event => {
    if (event.error !== 'aborted') failure = event.error === 'not-allowed' ? '麦克风权限未开启。' : '浏览器语音识别失败，可换 OpenAI 或 Groq。';
  };
  active.onend = () => {
    clearTimeout(timer);
    recognition = undefined;
    updateControls();
    if (transcript) send(transcript.slice(0,1600),true);
    else setStatus(failure || '这次没有听清，请再试一次。');
  };
  try {
    active.start();
    recognition = active;
    timer = setTimeout(() => { if (recognition === active) active.stop(); },30000);
    setStatus('正在听你说话，再点一次发送。');
    updateControls();
  } catch { setStatus('浏览器语音识别未能启动。'); }
}
async function capture() {
  if (recorder?.state === 'recording') { endRecording(recorder); return; }
  if (recognition) { try { recognition.stop(); } catch {} return; }
  if (!profile) { showSettings(); return; }
  const source = recognitionSource();
  unlockAudio();
  if (source === 'device') { captureDevice(); return; }
  const asrKey = keyFor(source);
  if (!asrKey) { showSettings('voice'); byId('voice-status').textContent = '请先填写所选语音识别服务的密钥。'; return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    setStatus('录音需要支持麦克风的 Safari 网页，也可以直接输入文字。');
    return;
  }
  unlockAudio();
  stopSound();
  pendingMic = true;
  updateControls();
  setStatus('正在打开麦克风…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const mime = ['audio/mp4','audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
    const current = new MediaRecorder(stream, mime ? {mimeType:mime} : undefined);
    const chunks = [];
    recorder = current;
    current.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
    current.addEventListener('error', () => {
      releaseMic();
      working = false;
      updateControls();
      setStatus('录音中断，请再试一次。');
    }, {once:true});
    current.addEventListener('stop', async () => {
      if (recorder !== current) return;
      releaseMic();
      working = true;
      updateControls();
      setStatus('正在识别你说的话…');
      try {
        const type = current.mimeType || chunks[0]?.type || 'audio/mp4';
        const extension = type.includes('webm') ? 'webm' : 'm4a';
        const form = new FormData();
        form.append('audio',new Blob(chunks,{type}),'recording.'+extension);
        const data = source === 'openai' ? await openaiTranscribe(asrKey,form)
          : await (await api('transcribe',form,asrKey,{'X-ASR-Provider':source})).json();
        await send(data.text,true);
      } catch (error) {
        setStatus(error.message);
      } finally {
        working = false;
        updateControls();
      }
    }, {once:true});
    current.start();
    timer = setTimeout(() => { if (current.state === 'recording') endRecording(current); }, 30000);
    setStatus('正在录音，再点一次发送。最长 30 秒。');
  } catch (error) {
    releaseMic();
    setStatus(error.name === 'NotAllowedError' ? '麦克风权限未开启。允许后可重试，也可以输入文字。' : '打不开麦克风，请再试一次。');
  } finally {
    pendingMic = false;
    updateControls();
  }
}
if (catalog) {
  for (const [id, config] of Object.entries(catalog)) {
    byId('provider').append(new Option(config.name,id));
  }
} else {
  setStatus('服务商列表加载失败，请刷新页面。');
}
byId('open-settings').addEventListener('click', () => showSettings());
byId('open-voice').addEventListener('click', () => showSettings('voice'));
byId('close-settings').addEventListener('click', () => settings.close());
byId('chat-tab').addEventListener('click', () => tab('chat'));
byId('voice-tab').addEventListener('click', () => tab('voice'));
byId('provider').addEventListener('change',syncProvider);
byId('voice-source').addEventListener('change',syncVoiceFields);
byId('asr-source').addEventListener('change',syncVoiceFields);
settings.addEventListener('close', () => {
  document.querySelector('.controls').prepend(captionRoot);
  listingRevision++;
  listing = false;
  updateConnectionButtons();
  for (const id of ['api-key','fish-key','openai-voice-key','groq-voice-key']) byId(id).value = '';
});
function populateModelPicker() {
  const picker = byId('available-models');
  const order = byId('model-sort').value === 'old' ? 1 : -1;
  const sorted = [...modelsForKey].sort((a,b) => {
    if (!a.created || !b.created) return Number(Boolean(b.created))-Number(Boolean(a.created)) || a.id.localeCompare(b.id);
    return order*(a.created-b.created) || a.id.localeCompare(b.id);
  });
  picker.replaceChildren(new Option('选择后会填入模型 ID',''));
  for (const {id} of sorted) picker.append(new Option(id,id));
  picker.value = sorted.some(item => item.id === byId('model').value) ? byId('model').value : '';
}
byId('model-sort').addEventListener('change',populateModelPicker);
byId('available-models').addEventListener('change',event => {
  if (event.target.value) { byId('model').value = event.target.value; resetConnectionFeedback(); }
});
function updateConnectionButtons() {
  const seconds = Math.max(0,Math.ceil((retryUntil-Date.now())/1000));
  const button = byId('save-settings');
  button.disabled = validating || listing || seconds>0;
  button.textContent = validating ? '正在验证…' : seconds ? seconds+' 秒后可重试' : '验证并连接';
  byId('load-models').disabled = validating || listing;
  byId('provider').disabled = validating;
  if (!seconds) { clearInterval(retryTimer); retryTimer = undefined; }
}
function connectionFeedback(text='',kind='info',help='') {
  byId('settings-status').textContent = text;
  byId('connection-feedback').hidden = !text;
  byId('connection-feedback').dataset.kind = kind;
  byId('error-links').hidden = !help;
  byId('billing-link').hidden = help!=='billing' && help!=='both';
  byId('limits-link').hidden = help!=='limits' && help!=='both' && help!=='billing';
}
function resetConnectionFeedback() {
  retryUntil = 0;
  connectionFeedback();
  updateConnectionButtons();
}
byId('api-key').addEventListener('input',() => {
  listingRevision++;
  modelsForKey = [];
  byId('model-picker').hidden = true;
  listing = false;
  resetConnectionFeedback();
});
byId('model').addEventListener('input',resetConnectionFeedback);
byId('load-models').addEventListener('click',async () => {
  if (listing || validating) return;
  const key = byId('api-key').value.trim() || connections.get('openai')?.key;
  if (!key || !/^sk-[!-~]{8,510}$/.test(key)) { connectionFeedback('请先填写 OpenAI API 密钥。','error'); return; }
  const revision = ++listingRevision;
  listing = true;
  updateConnectionButtons();
  connectionFeedback('正在读取账号的模型列表…');
  try {
    const response = await openaiRequest('/models',key);
    const models = availableChatModels(await response.json());
    if (revision!==listingRevision) return;
    modelsForKey = models;
    populateModelPicker();
    byId('model-picker').hidden = !models.length;
    connectionFeedback(models.length ? '已找到 '+models.length+' 个文本模型。选好后点「验证并连接」。' : '这个项目未返回可选的文本模型。你可以手动填入模型 ID。',models.length ? 'success' : 'info');
  } catch (error) {
    if (revision===listingRevision) connectionFeedback(error.message,'error',error.help);
  } finally {
    if (revision===listingRevision) { listing = false; updateConnectionButtons(); }
  }
});
byId('settings-form').addEventListener('submit',async event => {
  event.preventDefault();
  if (validating || listing || retryUntil>Date.now()) return;
  const provider = byId('provider').value;
  const field = byId('api-key');
  const enteredKey = field.value.trim();
  const model = byId('model').value.trim();
  let base = '';
  const showError = error => connectionFeedback(error,'error');
  if (!/^[A-Za-z0-9_.:@/-]{1,150}$/.test(model)) { showError('请输入有效的模型 ID。'); return; }
  try { if (provider==='custom') base = endpoint(byId('endpoint').value.trim()); }
  catch (error) { showError(error.message); return; }
  const saved = connections.get(provider);
  const key = enteredKey || (saved?.base===base ? saved.key : '') || '';
  if (provider==='openai' && !/^sk-[!-~]{8,510}$/.test(key)) { showError('请输入 OpenAI API 密钥。'); return; }
  if (provider==='deepseek' && (!/^sk-[!-~]{8,510}$/.test(key) || key.startsWith('sk-proj-'))) { showError('请输入 DeepSeek 开放平台的 API 密钥。'); return; }
  if ((key || provider!=='custom') && !/^[!-~]{8,512}$/.test(key)) { showError('请输入该服务商的有效 API 密钥。'); return; }
  const next = {provider,key,model,base};
  const nextName = byId('nickname').value.trim();
  validating = true;
  updateConnectionButtons();
  connectionFeedback('正在发送验证请求…');
  try {
    if (saved?.key!==key || saved.model!==model || saved.base!==base) await modelRequest(next,'connect',[],true,nextName);
    profile = next;
    nickname = nextName;
    preferredProvider = provider;
    connections.set(provider,next);
    try { localStorage.setItem('aska.nickname',nickname); localStorage.setItem('aska.provider',provider); } catch {}
    field.value = '';
    settings.close();
    byId('connection-label').textContent = catalog[provider].name;
    byId('open-settings').classList.add('online');
    updateVoiceLabel();
    setStatus('已连接 '+model);
  } catch (error) {
    connectionFeedback(error.message,'error',error.help);
    if (error.wait>0) {
      retryUntil = Date.now()+error.wait*1000;
      clearInterval(retryTimer);
      retryTimer = setInterval(updateConnectionButtons,250);
    }
  } finally {
    validating = false;
    updateConnectionButtons();
  }
});
function voiceFormSelection() {
  const source = byId('voice-source').value;
  const asr = byId('asr-source').value;
  const keys = {
    fish:byId('fish-key').value.trim(),
    openai:byId('openai-voice-key').value.trim(),
    groq:byId('groq-voice-key').value.trim(),
  };
  const reference = byId('voice-reference').value.trim() || asukaVoice;
  if (source === 'fish' && !/^[a-f0-9]{32}$/i.test(reference)) throw new Error('Fish Audio 声线 ID 应为 32 位。');
  if (Object.values(keys).some(key => key && !/^[!-~]{8,512}$/.test(key))) throw new Error('语音 API 密钥格式有误。');
  return {source,asr,keys,reference};
}
byId('voice-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const {source,asr,keys,reference} = voiceFormSelection();
    for (const [service,key] of Object.entries(keys)) {
      if (key) voiceKeys[service] = key;
    }
    voice = {source,asr,reference};
    responseCache.clear();
    try { localStorage.setItem('aska.voice',JSON.stringify(voice)); } catch {}
    settings.close();
    updateVoiceLabel();
    setStatus(source === 'fish' && !keyFor('fish') ? '已选明日香声线，合成新回复前请填 Fish Audio 密钥。' : '语音设置已保存');
  } catch (error) { byId('voice-status').textContent = error.message; }
});
function playSample(report) {
  stopSound();
  const token = speechToken;
  if (!samplePlayer) samplePlayer = new Audio('./aska-sample.mp3');
  samplePlayer.currentTime = 0;
  samplePlayer.onended = () => {
    if (speechToken!==token) return;
    endCaptions();
    report(report===setStatus ? initialStatus : '试听结束');
  };
  samplePlayer.play().then(() => {
    if (speechToken!==token) return;
    beginCaptions(sampleCues,'声线试听');
    captions.sync(sampleCues,[0,2.56,5.41,8.79],() => samplePlayer.currentTime,() => samplePlayer.duration);
    report('正在播放明日香声线样本…');
  }).catch(() => {
    if (speechToken===token) report('样本播放失败，可从语音设置打开原样本页面。');
  });
}
byId('caption-action').addEventListener('click',() => {
  if (captions.playing) {
    stopSound(true);
    setStatus('语音已停止');
  } else captions.hide();
});
byId('voice-preview').addEventListener('click', () => {
  const report = value => { byId('voice-status').textContent = value; };
  try {
    const {source,keys,reference} = voiceFormSelection();
    const key = keys[source] || keyFor(source);
    if (source === 'fish' && !key && reference === asukaVoice) { playSample(report); return; }
    unlockAudio();
    playReply([voicePreviewCue],{source,key,reference},report);
  } catch (error) { report(error.message); }
});
function waitForOfflineWorker(registration) {
  if (registration.active?.state==='activated') return Promise.resolve();
  const work = registration.installing || registration.waiting || registration.active;
  if (!work) return Promise.reject(new Error('No offline worker'));
  return new Promise((resolve,reject) => {
    function finish(error) {
      clearTimeout(timeout);
      work.removeEventListener('statechange',check);
      if (error) reject(error);
      else resolve();
    }
    function check() {
      if (work.state==='activated') finish();
      if (work.state==='redundant') finish(new Error('Offline installation failed'));
    }
    const timeout = setTimeout(() => finish(new Error('Offline installation timed out')),18000);
    work.addEventListener('statechange',check);
    check();
  });
}
byId('offline-install').addEventListener('click',async () => {
  const button = byId('offline-install'), status = byId('offline-status');
  if (!navigator.serviceWorker) {
    status.textContent = '当前浏览器无法保存入口，请用 Safari 打开。';
    return;
  }
  button.disabled = true;
  status.textContent = '正在将页面保存到这台设备…';
  try {
    const registration = await navigator.serviceWorker.register('./offline.js');
    await waitForOfflineWorker(registration);
    status.textContent = '已保存网页。iPhone 可通过 Safari 分享菜单添加到主屏幕。AI 对话仍需要连接模型服务。';
  } catch {
    status.textContent = '这次未能保存页面。请保持通话室可以打开，再用 Safari 重试。';
  } finally { button.disabled = false; }
});
byId('composer').addEventListener('submit', event => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text || working || pendingMic || recognition || recorder?.state === 'recording') return;
  if (!profile) { showSettings(); return; }
  message.value = '';
  send(text,false);
});
record.addEventListener('click', capture);
byId('demo').addEventListener('click', () => playSample(setStatus));
byId('clear').addEventListener('click', () => {
  if (!confirm('清空这台设备上的通话记录？')) return;
  stopSound();
  history = [];
  responseCache.clear();
  saveHistory();
  render();
  setStatus(initialStatus);
});
render();
updateVoiceLabel();
