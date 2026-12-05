/* The languages My-Brand-TV speaks: the one list the TV, the phone remote, the cleaner page, the server and the tests read.
   code: also the file name in tv/lang/ and cleaner/lang/ (English has none). name: as its speakers write it.
   rtl: written right to left. locale: for dates and times (Arabic keeps the 0-9 digits the clock font draws).
   cleaner.py reads the list below as JSON, so keep it plain JSON. */
window.MBTV_LANGS = [
  {"code": "en", "name": "English", "rtl": false, "locale": ""},
  {"code": "he", "name": "עברית", "rtl": true, "locale": "he-IL"},
  {"code": "ar", "name": "العربية", "rtl": true, "locale": "ar-u-nu-latn"},
  {"code": "es", "name": "Español", "rtl": false, "locale": "es"},
  {"code": "fr", "name": "Français", "rtl": false, "locale": "fr"},
  {"code": "de", "name": "Deutsch", "rtl": false, "locale": "de"},
  {"code": "pt", "name": "Português", "rtl": false, "locale": "pt-BR"},
  {"code": "it", "name": "Italiano", "rtl": false, "locale": "it"},
  {"code": "ru", "name": "Русский", "rtl": false, "locale": "ru"},
  {"code": "tr", "name": "Türkçe", "rtl": false, "locale": "tr"},
  {"code": "zh", "name": "简体中文", "rtl": false, "locale": "zh-CN"}
];
