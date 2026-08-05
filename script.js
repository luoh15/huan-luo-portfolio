const languageButton = document.querySelector('.language');
let language = localStorage.getItem('language') || 'zh';

function setLanguage(next) {
  language = next;
  document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-zh][data-en]').forEach((node) => {
    node.innerHTML = node.dataset[next];
  });
  languageButton.innerHTML = next === 'zh' ? '<span>中</span> / EN' : '中 / <span>EN</span>';
  document.title = next === 'zh' ? '罗欢 | 医学图像算法负责人' : 'Huan Luo | Medical Imaging Algorithm Lead';
  localStorage.setItem('language', next);
}

languageButton.addEventListener('click', () => setLanguage(language === 'zh' ? 'en' : 'zh'));
setLanguage(language);
document.querySelector('#year').textContent = new Date().getFullYear();

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((node) => observer.observe(node));
