import { DEFAULT_THEME, THEME_STORAGE_KEY } from '@/components/ui/theme';

export const THEME_SCRIPT = `(function(){
  var root = document.documentElement;
  var key = '${THEME_STORAGE_KEY}';
  var initial = '${DEFAULT_THEME}';
  function preference() {
    try {
      var value = localStorage.getItem(key);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }
  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  }
  setTheme(preference() || initial);
})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
