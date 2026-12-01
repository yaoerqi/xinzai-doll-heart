/* Local, reversible interface translation. Stored records and form values stay unchanged. */
(() => {
  'use strict';
  const key = 'xinzai-language', supported = ['zh-CN', 'en'];
  let language = 'zh-CN';
  try { const saved = localStorage.getItem(key); if (supported.includes(saved)) language = saved; } catch {}
  const english = window.XinZaiEnglish || {};
  const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fragments = Object.keys(english).filter(text => text.length >= 2 && /[\u3400-\u9fff]/.test(text))
    .sort((a, b) => b.length - a.length);
  const fragmentPattern = new RegExp(fragments.map(escapeRegex).join('|'), 'g');
  const unit = (n, one, many = one + 's') => `${n} ${Number(n) === 1 ? one : many}`;
  const patterns = [
    [/^(.+)在你身边$/, (_, name) => `${name} is by your side`],
    [/^(.+)和我的小世界$/, (_, name) => `My little world with ${name}`],
    [/^(.+)的心脏$/, (_, name) => `${name}'s heart`],
    [/^(.+)的头像$/, (_, name) => `${name}'s portrait`],
    [/^(.+)的一封小来信$/, (_, name) => `A little letter from ${name}`],
    [/^查看(.+)的来信$/, (_, name) => `Read ${name}'s letter`],
    [/^(.+)有一句悄悄话想对你说$/, (_, name) => `${name} has a little secret to share`],
    [/^和 (.+) 的回忆( · 同步冲突保留副本)?$/, (_, name, conflict) => `Memories with ${name}${conflict ? ' · Sync conflict copy' : ''}`],
    [/^(.+)的旅行护照$/, (_, name) => `${name}'s travel passport`],
    [/^(.+)的小世界$/, (_, name) => `${name}'s little world`],
    [/^(.+)的小小日常$/, (_, name) => `${name}'s little everyday moments`],
    [/^陪着你的 (.+) ♡$/, (_, name) => `Always with you, ${name} ♡`],
    [/^(♡\s*.+ & YOU) · 心仔(?: XINZAI)?$/, (_, label) => `${label} · XinZai`],
    [/^(\d+) 份回忆，(\d+) 个被记住的日子$/, (_, n, days) => `${unit(n, 'memory', 'memories')}, ${unit(days, 'day')} to remember`],
    [/^找到 (\d+) 份回忆$/, (_, n) => `${unit(n, 'memory', 'memories')} found`],
    [/^(\d+) 份共同回忆$/, (_, n) => `${unit(n, 'shared memory', 'shared memories')}`],
    [/^已收集 (\d+) 座城市的印章$/, (_, n) => `${unit(n, 'city stamp')} collected`],
    [/^翻到 (.+) 的「$/, (_, date) => `Looking back at ${date}, “`],
    [/^(\d+) 份回忆，保留到你主动清理$/, (_, n) => `${unit(n, 'memory', 'memories')}, kept until you remove them`],
    [/^(\d+) 张照片$/, (_, n) => unit(n, 'photo')],
    [/^已选 (\d+)\/9 张 · 点击继续添加$/, (_, n) => `${n}/9 photos selected · Tap to add more`],
    [/^这份回忆还能添加 (\d+) 张照片$/, (_, n) => `You can add ${unit(n, 'more photo')} to this memory`],
    [/^(\d+) 张照片已处理并存入草稿$/, (_, n) => `${unit(n, 'photo')} processed and saved in your draft`],
    [/^第 (\d+) 张照片$/, (_, n) => `Photo ${n}`],
    [/^查看第 (\d+) 张照片$/, (_, n) => `View photo ${n}`],
    [/^前移第 (\d+) 张$/, (_, n) => `Move photo ${n} earlier`],
    [/^移除第 (\d+) 张$/, (_, n) => `Remove photo ${n}`],
    [/^(.+) 第 (\d+) 张$/, (_, name, n) => `${name} · Photo ${n}`],
    [/^(\d{4}-\d{2}-\d{2})，(\d+)份回忆$/, (_, date, n) => `${date}, ${unit(n, 'memory', 'memories')}`],
    [/^(\d+) 篇$/, (_, n) => unit(n, 'memory', 'memories')],
    [/^(\d+) 份回忆$/, (_, n) => unit(n, 'memory', 'memories')],
    [/^发现 (\d+) 个 BLE 设备$/, (_, n) => `${unit(n, 'BLE device')} found`],
    [/^(\d+) 年 (\d+) 月$/, (_, year, month) => new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(Number(year), Number(month) - 1, 1))],
  ];
  function t(value) {
    const source = String(value ?? '');
    if (language !== 'en' || !/[\u3400-\u9fff]/.test(source)) return source;
    const text = source.trim();
    let translated = english[text];
    if (translated === undefined) {
      for (const [pattern, replace] of patterns) {
        if (pattern.test(text)) { translated = text.replace(pattern, replace); break; }
      }
    }
    if (translated === undefined) translated = text.replace(fragmentPattern, match => english[match]);
    return source.slice(0, source.indexOf(text)) + translated + source.slice(source.indexOf(text) + text.length);
  }
  function setLanguage(value) {
    if (!supported.includes(value)) return false;
    let persisted = true;
    try { localStorage.setItem(key, value); } catch { persisted = false; }
    language = value;
    document.documentElement.lang = value;
    window.dispatchEvent(new CustomEvent('xinzai-language-changed', { detail: { language, persisted } }));
    return persisted;
  }
  document.documentElement.lang = language;
  window.I18n = Object.freeze({ t, language: () => language, locale: () => language === 'en' ? 'en' : 'zh-CN', setLanguage });
})();
