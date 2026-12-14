/**
 * READ – THINK – CREATE · «Ұлан» газетіне мақала қабылдау вебхугі
 *
 * Script Properties:
 *   WEBHOOK_SECRET        — міндетті, қосымшадағы VITE_ULAN_WEBHOOK_TOKEN мәнімен бірдей
 *   SPREADSHEET_ID        — міндетті емес; берілмесе, скрипт өзі жаңа кесте жасайды
 *   ULAN_EDITOR_EMAIL     — міндетті емес; редакторға хабарлама жіберу үшін
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me,
 *         Who has access: Anyone. Алынған /exec мекенжайын VITE_ULAN_WEBHOOK_URL-ге жазыңыз.
 */

var ARTICLE_HEADERS = [
  'Уақыт',
  'Жіберу ID',
  'Мақала ID',
  'Оқушы',
  'Сынып',
  'Мектеп',
  'Мақала тақырыбы',
  'Кітап',
  'Мәтін',
  'Күйі',
];

/**
 * Script Properties мәнін қайтарады. Егер жобада DeployConfig.gs болса,
 * онда оның RTC_DEPLOY_CONFIG нысаны қосымша қолдау көрсетеді.
 * Нақты құпиясөзді GitHub-қа емес, осы файлға немесе Script Properties-ке жазыңыз.
 */
function configValue_(key) {
  var value = PropertiesService.getScriptProperties().getProperty(key);
  if (value) return value;
  if (
    typeof RTC_DEPLOY_CONFIG !== 'undefined' &&
    RTC_DEPLOY_CONFIG &&
    RTC_DEPLOY_CONFIG[key]
  ) {
    return String(RTC_DEPLOY_CONFIG[key]);
  }
  return '';
}

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'READ – THINK – CREATE · Ulan webhook',
    ready: true,
  });
}

function doPost(e) {
  try {
    var expectedSecret = configValue_('WEBHOOK_SECRET');
    if (!expectedSecret) {
      return jsonResponse({
        ok: false,
        message: 'WEBHOOK_SECRET скрипт қасиетінде орнатылмаған.',
      });
    }

    var body = parseBody_(e);
    if (String(body.token || '') !== expectedSecret) {
      return jsonResponse({ ok: false, message: 'Рұқсат жоқ.' });
    }
    if (body.action !== 'submitArticle') {
      return jsonResponse({ ok: false, message: 'Белгісіз әрекет.' });
    }

    var articleId = requiredText_(body.articleId, 'Мақала ID', 1, 120);
    var studentName = requiredText_(body.studentName, 'Оқушы аты', 2, 120);
    var className = requiredText_(body.className, 'Сынып', 1, 80);
    var schoolName = optionalText_(body.schoolName, 120);
    var title = requiredText_(body.title, 'Мақала тақырыбы', 3, 140);
    var text = requiredText_(body.body, 'Мақала мәтіні', 50, 5000);
    var bookTitle = optionalText_(body.bookTitle, 160);

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var sheet = getOrCreateSheet_();
      var values = sheet.getDataRange().getValues();
      for (var i = 1; i < values.length; i += 1) {
        if (String(values[i][2]) === articleId) {
          return jsonResponse({
            ok: true,
            submissionId: String(values[i][1]),
            duplicate: true,
          });
        }
      }

      var submissionId = 'ulan-' + articleId + '-' + Date.now();
      var row = [
        new Date(),
        submissionId,
        articleId,
        studentName,
        className,
        schoolName,
        title,
        bookTitle,
        text,
        'Жаңа',
      ];
      sheet.appendRow(row.map(safeCell_));
      var age = sheet.getLastRow();
      if (age >= 2) {
        sheet.getRange(age, 1, 1, ARTICLE_HEADERS.length).setVerticalAlignment('top');
      }

      var emailSent = false;
      var editorEmail = configValue_('ULAN_EDITOR_EMAIL');
      if (editorEmail) {
        try {
          MailApp.sendEmail({
            to: editorEmail,
            subject: '«Ұлан»: ' + title,
            body:
              'Жіберу ID: ' + submissionId + '\n' +
              'Оқушы: ' + studentName + '\n' +
              'Сынып: ' + className + '\n' +
              'Мектеп: ' + schoolName + '\n' +
              'Кітап: ' + bookTitle + '\n\n' +
              title + '\n\n' + text,
          });
          emailSent = true;
        } catch (mailError) {
          emailSent = false;
        }
      }

      return jsonResponse({
        ok: true,
        submissionId: submissionId,
        emailSent: emailSent,
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return jsonResponse({
      ok: false,
      message: error && error.message ? error.message : 'Мақаланы қабылдау мүмкін болмады.',
    });
  }
}

/** Бір рет қолмен іске қосуға болады: кестені дайындайды. */
function setup() {
  var sheet = getOrCreateSheet_();
  return 'Дайын: ' + sheet.getParent().getName();
}

function parseBody_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    throw new Error('JSON денесі дұрыс емес.');
  }
}

function requiredText_(value, label, min, max) {
  var text = String(value === null || value === undefined ? '' : value).trim();
  if (text.length < min) {
    throw new Error(label + ' тым қысқа.');
  }
  if (text.length > max) {
    throw new Error(label + ' тым ұзын.');
  }
  return text;
}

function optionalText_(value, max) {
  return String(value === null || value === undefined ? '' : value).trim().slice(0, max);
}

function getOrCreateSheet_() {
  var props = PropertiesService.getScriptProperties();
  var spreadsheetId = configValue_('SPREADSHEET_ID');
  var spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create('READ – THINK – CREATE · Ұлан мақалалары');
    props.setProperty('SPREADSHEET_ID', spreadsheet.getId());
  }

  var sheet = spreadsheet.getSheetByName('Мақалалар');
  if (!sheet) {
    sheet = spreadsheet.insertSheet('Мақалалар');
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ARTICLE_HEADERS);
    sheet.getRange(1, 1, 1, ARTICLE_HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#EEF2FF')
      .setFontColor('#1D39C4');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 160);
    sheet.setColumnWidth(2, 210);
    sheet.setColumnWidth(3, 210);
    sheet.setColumnWidth(4, 180);
    sheet.setColumnWidth(5, 120);
    sheet.setColumnWidth(6, 160);
    sheet.setColumnWidth(7, 260);
    sheet.setColumnWidth(8, 180);
    sheet.setColumnWidth(9, 560);
    sheet.setColumnWidth(10, 100);
    sheet.getRange(1, 9, sheet.getMaxRows(), 1).setWrap(true);
  }

  return sheet;
}

/** Алдыңғы жақшалардан (формула инъекциясынан) қорғайды. */
function safeCell_(value) {
  if (typeof value !== 'string') return value;
  var cleaned = value.replace(/\u0000/g, '');
  if (/^[=+\-@]/.test(cleaned)) return "'" + cleaned;
  return cleaned;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
