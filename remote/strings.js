/* The phone remote: Hebrew and Arabic for its own texts. Each row is [English, Hebrew, Arabic]; {name} parts are filled in.
   Names it shares with the TV (designs, backgrounds, studio styles and colors) come from ../tv/strings.js. */
(function () {
  "use strict";
  var ROWS = [
    ["My-Brand-TV Remote", "השלט של My-Brand-TV", "جهاز التحكم لـ My-Brand-TV"],
    ["Connecting…", "מתחבר…", "جارٍ الاتصال…"],
    ["Connected to your TV", "מחובר לטלוויזיה", "متصل بالتلفاز"],
    ["Can't reach the TV", "אין חיבור לטלוויזיה", "تعذّر الوصول إلى التلفاز"],
    ["Up", "למעלה", "أعلى"], ["Down", "למטה", "أسفل"], ["Left", "שמאלה", "يسار"], ["Right", "ימינה", "يمين"],
    ["Back", "חזרה", "رجوع"],
    ["Home", "בית", "الرئيسية"],
    ["Rest", "מנוחה", "استراحة"],
    ["Open on the TV", "פתיחה בטלוויזיה", "افتح على التلفاز"],
    ["Studio", "סטודיו", "الاستوديو"],
    ["Make a wallpaper", "יצירת טפט", "اصنع خلفية"],
    ["Change the look", "שינוי המראה", "غيّر المظهر"],
    ["Today and the week", "היום והשבוע", "اليوم والأسبوع"],
    ["Weather, screensaver", "מזג אוויר, שומר מסך", "الطقس، شاشة التوقف"],
    ["Your apps", "האפליקציות שלך", "تطبيقاتك"],
    ["Make the TV yours", "הטלוויזיה בסגנון שלך", "اجعل التلفاز على ذوقك"],
    ["Tap a design or a background. The TV changes right away.", "הקישו על עיצוב או רקע. הטלוויזיה משתנה מיד.", "اضغط على تصميم أو خلفية. يتغيّر التلفاز فورًا."],
    ["Your photos", "התמונות שלך", "صورك"],
    ["Add photos", "הוספת תמונות", "أضف صورًا"],
    ["Free and offline. Pick a style and colors, then send it to the TV.", "בחינם וללא אינטרנט. בחרו סגנון וצבעים ושלחו לטלוויזיה.", "مجاني ودون إنترنت. اختر نمطًا وألوانًا ثم أرسله إلى التلفاز."],
    ["Put it on the TV", "שליחה לטלוויזיה", "اعرضه على التلفاز"],
    ["Sending…", "שולח…", "جارٍ الإرسال…"],
    ["Sending {i} of {n}…", "שולח {i} מתוך {n}…", "جارٍ إرسال {i} من {n}…"],
    ["It's on the TV now. Saved to your wallpapers too.", "זה בטלוויזיה עכשיו, ונשמר גם בטפטים שלך.", "إنه على التلفاز الآن، وحُفظ في خلفياتك أيضًا."],
    ["Your photo is on the TV.", "התמונה שלך בטלוויזיה.", "صورتك على التلفاز."],
    ["{n} photos added. The first one is on the TV.", "נוספו {n} תמונות. הראשונה מוצגת בטלוויזיה.", "أُضيفت {n} صور. الأولى معروضة على التلفاز."],
    ["{n} couldn't be added.", "לא ניתן היה להוסיף {n}.", "تعذّرت إضافة {n}."],
    ["Delete “{name}” from the TV?", "למחוק את „{name}” מהטלוויזיה?", "حذف «{name}» من التلفاز؟"],
    ["Delete", "מחיקה", "حذف"],
    ["Remote", "שלט", "التحكم"],
    ["Look", "מראה", "المظهر"]
  ];
  var he = {}, ar = {};
  ROWS.forEach(function (r) { he[r[0]] = r[1]; ar[r[0]] = r[2]; });
  window.MBTV_I18N.add({ he: he, ar: ar });
})();
