import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_ATTRIBUTE,
} from '@/components/ui/theme';

export const THEME_SCRIPT = `(function(){
  var root = document.documentElement;
  var key = '${THEME_STORAGE_KEY}';
  var switching = '${THEME_SWITCHING_ATTRIBUTE}';
  var changeEvent = '${THEME_CHANGE_EVENT}';
  function preference() {
    try {
      var value = localStorage.getItem(key);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }
  function setTheme(theme, withGuard) {
    if (withGuard) root.setAttribute(switching, '');
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    if (withGuard) {
      setTimeout(function () { root.removeAttribute(switching); }, 0);
    }
  }
  try {
    var media = window.matchMedia('(prefers-color-scheme: dark)');
    setTheme(preference() || (media.matches ? 'dark' : 'light'), false);
    media.addEventListener('change', function (event) {
      if (preference()) return;
      var theme = event.matches ? 'dark' : 'light';
      setTheme(theme, true);
      window.dispatchEvent(new CustomEvent(changeEvent, { detail: theme }));
    });
  } catch (error) {
    setTheme('light', false);
  }
})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
