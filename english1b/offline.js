if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../english1b-sw.js", document.currentScript.src)).catch(error => {
    console.warn("英语 1B 离线缓存未能启用", error);
  });
}

// The two Day 1 pages use the same words and previously had no saved spelling queue.
const day1Spelling = (() => {
  const key = "english1b_day1_spelling_retries_v1";
  const remaining = Object.create(null);
  try { Object.assign(remaining, JSON.parse(localStorage.getItem(key) || "{}")); } catch (error) {}
  return {
    remaining(word) { return remaining[word] || 0; },
    record(word, correct) {
      if (correct) {
        const count = remaining[word] || 0;
        if (count > 1) remaining[word] = count - 1;
        else delete remaining[word];
      } else {
        remaining[word] = 3;
      }
      try { localStorage.setItem(key, JSON.stringify(remaining)); } catch (error) {}
      return remaining[word] || 0;
    }
  };
})();
