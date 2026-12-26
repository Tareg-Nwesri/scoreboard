// Menu and dialog texts. The pages have their own ar.json / en.json in web/.
export const texts = {
  ar: {
    file: 'ملف', openBrowser: 'فتح في المتصفح', backup: 'نسخة احتياطية الآن', dataFolder: 'فتح مجلد البيانات', quit: 'إغلاق البرنامج',
    phones: 'الهواتف', noNetwork: 'لا توجد شبكة', copyAddress: 'نسخ عنوان الهواتف',
    view: 'عرض', back: 'رجوع', reload: 'تحديث', zoomIn: 'تكبير', zoomOut: 'تصغير', zoomReset: 'الحجم الأصلي', fullscreen: 'ملء الشاشة',
    help: 'مساعدة', guide: 'دليل الاستخدام', latest: 'آخر إصدار', version: 'الإصدار {v}',
    backupDone: 'تم حفظ النسخة الاحتياطية.', showFile: 'عرض الملف', ok: 'حسنًا',
    closeTitle: 'إيقاف لوحة النتائج؟', closeBody: 'الأجهزة المتصلة الآن (هواتف وOBS): {n}. ستنقطع عند الإغلاق.', closeYes: 'إيقاف وإغلاق', cancel: 'إلغاء',
    portTitle: 'برنامج آخر يستخدم المنفذ {port}', portBody: 'أغلق البرنامج الآخر ثم أعد المحاولة. إذا استخدمت المنفذ {next} يجب تغيير الرقم في روابط OBS أيضًا.', retry: 'إعادة المحاولة', usePort: 'استخدام {next}',
    failed: 'تعذر تشغيل لوحة النتائج',
  },
  en: {
    file: 'File', openBrowser: 'Open in browser', backup: 'Back up now', dataFolder: 'Open data folder', quit: 'Quit',
    phones: 'Phones', noNetwork: 'No network', copyAddress: 'Copy address for phones',
    view: 'View', back: 'Back', reload: 'Reload', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomReset: 'Actual size', fullscreen: 'Full screen',
    help: 'Help', guide: 'Guide', latest: 'Latest version', version: 'Version {v}',
    backupDone: 'Backup saved.', showFile: 'Show file', ok: 'OK',
    closeTitle: 'Stop the scoreboard?', closeBody: 'Devices connected now (phones and OBS): {n}. They will be cut off.', closeYes: 'Stop and close', cancel: 'Cancel',
    portTitle: 'Another program is using port {port}', portBody: 'Close the other program and try again. If you use {next} instead, change the number in your OBS links too.', retry: 'Try again', usePort: 'Use {next}',
    failed: 'The scoreboard could not start',
  },
};

export const translator = (lang) => (key, vars = {}) =>
  Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), (texts[lang] ?? texts.ar)[key]);
