export const sampleCues = [
  {japanese:'私が選ばれたのは当然でしょう。',chinese:'我被选中当然是理所应当。',english:'Of course I was chosen.'},
  {japanese:'誰よりも優れた能力を持っているんだから。',chinese:'因为我的能力比谁都强。',english:'I’m more capable than anyone else.'},
  {japanese:'他の人たちは私のレベルには到底及ばないわ。',chinese:'其他人根本达不到我的水平。',english:'The others aren’t even close to my level.'},
  {japanese:'これが天才の宿命ね。',chinese:'这就是天才的宿命吧。',english:'I guess that’s the fate of a genius.'},
];
export const voicePreviewCue = {
  japanese:'あんた、まだそこにいるの？ ふふ、待っててあげたんだから。',
  chinese:'你还在那里吗？哼哼，我可是一直在等你。',
  english:'Are you still there? Heh, I waited for you, you know.',
};

function pausePoints(buffer) {
  if (!buffer?.numberOfChannels) return [];
  const pcm = buffer.getChannelData(0);
  const width = Math.max(16,Math.round(buffer.sampleRate*0.025));
  const energy = [];
  for (let start=0; start+width<=pcm.length; start+=width) {
    let squared = 0;
    for (let i=start; i<start+width; i+=8) squared += pcm[i]*pcm[i];
    energy.push(Math.sqrt(squared/Math.ceil(width/8)));
  }
  const sorted = [...energy].sort((a,b) => a-b);
  const threshold = Math.max(0.005,(sorted[Math.floor(sorted.length*0.7)] || 0)*0.12);
  const pauses = [];
  for (let start=0; start<energy.length;) {
    if (energy[start] >= threshold) { start++; continue; }
    let end = start+1;
    while (end<energy.length && energy[end]<threshold) end++;
    if (start>0 && end<energy.length && end-start>=4) pauses.push(end*width/buffer.sampleRate);
    start = end;
  }
  return pauses;
}
export function cueStarts(cues,duration,buffer=null) {
  if (cues.length<2 || !Number.isFinite(duration) || duration<=0) return [0];
  const lengths = cues.map(cue => Math.max(3,[...cue.japanese.replace(/\s/g,'')].length)+2);
  const total = lengths.reduce((sum,length) => sum+length,0);
  const pauses = pausePoints(buffer);
  const minimum = Math.min(0.45,duration/cues.length/2);
  const starts = [0];
  let elapsed = 0;
  for (let i=1; i<cues.length; i++) {
    elapsed += lengths[i-1];
    const predicted = elapsed/total*duration;
    const lower = starts[i-1]+minimum;
    const upper = duration-(cues.length-i)*minimum;
    const target = Math.max(lower,Math.min(upper,predicted));
    const nearby = pauses.filter(time => time>=lower && time<=upper && Math.abs(time-target)<=0.65);
    const chosen = nearby.reduce((best,time) => best===null || Math.abs(time-target)<Math.abs(best-target) ? time : best,null);
    starts.push(chosen ?? target);
  }
  return starts;
}

export function createCaptionPlayer(root) {
  const rows = [...root.querySelectorAll('[data-caption]')];
  const playback = root.querySelector('progress');
  const state = root.querySelector('[data-play-state]');
  const count = root.querySelector('[data-cue-count]');
  const action = root.querySelector('button');
  let frame = 0, index = -1, playing = false;

  function show(cues,next) {
    if (index===next) return;
    index = next;
    const current = cues[index];
    for (const row of rows) {
      const text = current[row.dataset.caption] || '';
      row.hidden = !text;
      row.querySelector('p').textContent = text;
    }
    count.textContent = (index+1)+' / '+cues.length;
    root.dataset.cue = String(index%2);
  }
  function mode(active,label) {
    playing = active;
    root.dataset.playing = String(active);
    state.textContent = label;
    action.textContent = active ? '停止' : '收起';
  }
  return {
    get playing() { return playing; },
    start(cues,source) {
      cancelAnimationFrame(frame);
      root.hidden = false;
      index = -1;
      mode(true,source);
      playback.value = 0;
      show(cues,0);
    },
    sync(cues,starts,time,duration) {
      const tick = () => {
        if (!playing) return;
        const elapsed = time();
        let current = 0;
        for (let i=1; i<starts.length && elapsed>=starts[i]; i++) current = i;
        show(cues,current);
        if (duration()>0) playback.value = Math.min(1,elapsed/duration());
        frame = requestAnimationFrame(tick);
      };
      cancelAnimationFrame(frame);
      tick();
    },
    segment(cues,next) {
      show(cues,next);
      playback.value = next/cues.length;
    },
    finish(label='播放结束') {
      cancelAnimationFrame(frame);
      if (label==='播放结束') playback.value = 1;
      mode(false,label);
    },
    hide() {
      cancelAnimationFrame(frame);
      mode(false,'');
      root.hidden = true;
    },
  };
}
