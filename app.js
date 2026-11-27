function promptText(prompt) {
  const clean = node => node.textContent.replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();
  const lines = [...prompt.querySelector('.prompt-richtext').children]
    .map(node => node.tagName === 'UL' ? [...node.children].map(clean).join('\n') : clean(node))
    .filter(Boolean);
  return lines.join('\n\n');
}

document.querySelectorAll('.copy-prompt').forEach(button => {
  button.addEventListener('click', async () => {
    const prompt = button.closest('.prompt-body')?.querySelector('.prompt-copy');
    const status = document.getElementById('copy-status');
    if (!prompt) return;
    const text = promptText(prompt);
    try {
      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(text); copied = true; } catch { /* Use the user-gesture fallback below. */ }
      }
      if (!copied) {
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.append(field);
        field.select();
        copied = document.execCommand('copy');
        field.remove();
        button.focus({ preventScroll: true });
      }
      if (!copied) throw new Error('Clipboard is unavailable');
      if (status) status.textContent = 'Промт скопирован';
      button.classList.add('copied');
      window.clearTimeout(button._copyResetTimer);
      button._copyResetTimer = window.setTimeout(() => button.classList.remove('copied'), 1800);
    } catch {
      if (status) status.textContent = 'Не удалось скопировать. Выдели текст промта и скопируй вручную.';
      window.getSelection().removeAllRanges();
      const range = document.createRange();
      range.selectNodeContents(prompt);
      window.getSelection().addRange(range);
    }
  });
});

// Fallback for browsers without support for exclusive named details groups.
document.querySelectorAll('.prompt-item').forEach(item => {
  item.querySelector('summary').addEventListener('click', event => {
    event.preventDefault();
    const summary = item.querySelector('summary');
    const previousTop = summary.getBoundingClientRect().top;
    const shouldOpen = !item.open;
    document.querySelectorAll('.prompt-item').forEach(other => { other.open = false; });
    item.open = shouldOpen;
    // Keep the clicked row under the pointer when a long preceding prompt closes.
    window.scrollBy({ top: summary.getBoundingClientRect().top - previousTop, behavior: 'instant' });
  });
});
document.querySelectorAll('.prompt-item').forEach(item => item.addEventListener('toggle', () => {
  if (item.open) {
    document.querySelectorAll('.prompt-item').forEach(other => {
      if (other !== item) other.open = false;
    });
  }
}));

// Reveal the chat in a staggered sequence as its rows enter the viewport.
const chatMessages = [...document.querySelectorAll('#about .chat-message')];
if (chatMessages.length) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    chatMessages.forEach(message => message.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.22, rootMargin: '0px 0px -12% 0px' });
    chatMessages.forEach(message => observer.observe(message));
  }
}

const mobileMenuButton = document.querySelector('.mobile-menu-toggle');
const mainNavigation = mobileMenuButton?.closest('nav');
function closeMobileMenu() {
 mainNavigation?.classList.remove('menu-open');
 mobileMenuButton?.setAttribute('aria-expanded', 'false');
 mobileMenuButton?.setAttribute('aria-label', 'Открыть меню');
 if (mobileMenuButton) mobileMenuButton.textContent = 'Меню';
}
mobileMenuButton?.addEventListener('click', () => {
 const open = mainNavigation.classList.toggle('menu-open');
 mobileMenuButton.setAttribute('aria-expanded', String(open));
 mobileMenuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
 mobileMenuButton.textContent = open ? 'Закрыть' : 'Меню';
});
mainNavigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMobileMenu));
document.addEventListener('keydown', event => {
 if (event.key === 'Escape' && mainNavigation?.classList.contains('menu-open')) {
  closeMobileMenu(); mobileMenuButton.focus();
 }
});
document.addEventListener('click', event => {
 if (mainNavigation && !mainNavigation.contains(event.target)) closeMobileMenu();
});
