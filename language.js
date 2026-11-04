/* Translate only application UI; preserve personal content, input values and hosting branding. */
(() => {
  'use strict';
  const originals = new WeakMap(), attributes = new WeakMap();
  const roots = () => [document.querySelector('.app-shell'), document.querySelector('#modal'), document.querySelector('#toast')].filter(Boolean);
  const personal = '[data-i18n-user], [data-i18n-skip], script, style, textarea, input, code, '
    + '.memory-info h3, .memory-info p, .card-preview h3, .card-preview p, '
    + '.timeline-item h4, .timeline-item p, .doll-passport h2, .doll-initial, '
    + '.share-location-preview, .revisit-card strong, .city-stamp strong, .route-history h4, '
    + '#active-doll option, select[name="dollId"] option, #city-filter option:not([value=""]), '
    + '[data-shangma-branding]';
  const observer = new MutationObserver(() => apply());
  function observe() {
    for (const root of roots()) observer.observe(root, {
      childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['aria-label', 'title', 'alt', 'placeholder']
    });
  }
  function translateText(node) {
    if (node.parentElement?.closest(personal)) return;
    let saved = originals.get(node);
    if (!saved || node.data !== saved.output) saved = { source: node.data };
    saved.output = I18n.t(saved.source);
    if (node.data !== saved.output) node.data = saved.output;
    originals.set(node, saved);
  }
  function translateAttributes(element) {
    if (element.closest(personal) || element.matches('.memory-card img, .card-preview img, .album-full, .album-thumbnails img')) return;
    const saved = attributes.get(element) || {};
    for (const name of ['aria-label', 'title', 'alt', 'placeholder']) {
      if (!element.hasAttribute(name)) continue;
      const value = element.getAttribute(name);
      if (!saved[name] || value !== saved[name].output) saved[name] = { source: value };
      saved[name].output = I18n.t(saved[name].source);
      if (value !== saved[name].output) element.setAttribute(name, saved[name].output);
    }
    attributes.set(element, saved);
  }
  function apply() {
    observer.disconnect();
    try {
      for (const root of roots()) {
        // HTML options without a value inherit their label; freeze that canonical value before translating.
        for (const option of root.querySelectorAll('option:not([value])')) option.setAttribute('value', option.value);
        translateAttributes(root);
        for (const element of root.querySelectorAll('*')) translateAttributes(element);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node; while ((node = walker.nextNode())) translateText(node);
      }
      document.title = I18n.t('心仔 · 每一程，都有你');
      const description = document.querySelector('meta[name="description"]');
      if (description) description.content = I18n.language() === 'en'
        ? 'XinZai · A little heart for your doll, a warm place for your shared memories.'
        : '心仔 · 把一起走过的日常，变成有温度的回忆。娃娃陪伴 App 交互原型。';
      const label = document.querySelector('[data-language-open]');
      if (label) label.textContent = I18n.language() === 'en' ? 'English' : '简体中文';
      document.querySelectorAll('[data-language-option]').forEach(button => {
        const selected = button.dataset.languageOption === I18n.language();
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('selected', selected);
      });
    } finally { observe(); }
  }
  function settings() {
    if (typeof page === 'undefined' || page !== 'profile' || document.querySelector('#language-settings')) return;
    document.querySelector('.profile-grid').insertAdjacentHTML('afterend',
      '<section class="settings-card" id="language-settings"><h3>设置</h3><div class="setting-row">'
      + '<span>语言<small>选择界面语言，回忆和娃娃名字保持原样</small></span>'
      + '<button class="text-button language-current" type="button" data-language-open data-i18n-skip aria-haspopup="dialog">'
      + (I18n.language() === 'en' ? 'English' : '简体中文') + ' ›</button></div></section>');
  }
  function openLanguages() {
    modal('语言设置', '<p class="language-description">选择界面语言，回忆和娃娃名字保持原样</p>'
      + '<div class="language-options" role="group" aria-label="语言">'
      + '<button type="button" class="language-option" data-language-option="zh-CN" data-i18n-skip aria-pressed="false">简体中文 <small>Chinese, Simplified</small><span aria-hidden="true">✓</span></button>'
      + '<button type="button" class="language-option" data-language-option="en" data-i18n-skip aria-pressed="false">English <small>英语</small><span aria-hidden="true">✓</span></button></div>'
      + '<p class="view-note">语言偏好仅保存在本机</p><button type="button" class="primary full-width" data-action="close">关闭</button>');
    apply();
  }
  const baseRender = render;
  render = function(focus = false) { baseRender(focus); settings(); apply(); };
  document.addEventListener('click', event => {
    if (event.target.closest('[data-language-open]')) openLanguages();
    const option = event.target.closest('[data-language-option]');
    if (option) {
      const persisted = I18n.setLanguage(option.dataset.languageOption);
      toast(persisted ? '语言已切换' : '无法记住语言选择，本次仍可使用');
    }
  });
  window.addEventListener('xinzai-language-changed', apply);
  window.XinZaiLanguage = Object.freeze({ refresh: apply, open: openLanguages });
  settings(); apply();
})();
