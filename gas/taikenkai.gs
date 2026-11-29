/*** NEXT STORY 無料体験会　申込受付 ＋ 自動リマインド ***
 *
 * できること
 *  1. 申込を受け取ったら：スプレッドシートに記録／申込者へ受付メール／ゆわへ通知
 *  2. 前日19時ごろ：その回の申込者へ「前日リマインド」
 *  3. 当日18時ごろ：その回の申込者へ「当日リマインド」
 *
 * 日時は、申込者が選んだ文字（例：2026年12月2日（水）20:00〜21:00）から読み取ります。
 * なので、日程が変わっても「申込ページの DATES」を書きかえるだけでOK。
 * このファイルを書きかえる必要はありません。
 */

/* ▼▼▼ 設定：ここだけ確認・変更すればOK ▼▼▼ */
var SHEET_NAME   = 'NEXT STORY 体験会申込';
var NOTIFY_EMAIL = 'yuwa.sakuraba@gmail.com';   // ゆわへの通知先
var SENDER_NAME  = 'ゆわ';                        // 申込者に届くときの差出人名
var ZOOM_URL     = 'https://us06web.zoom.us/j/3745046624';
var ZOOM_ID      = '374 504 6624';
var REMIND_DAY_BEFORE_HOUR = 19;  // 前日リマインド：前日の何時から
var REMIND_SAME_DAY_HOUR   = 18;  // 当日リマインド：当日の何時から
/* ▲▲▲ ここまで ▲▲▲ */

var HEADERS = ['申込日時', 'お名前', 'メールアドレス', '希望日時', '今の気持ち', '前日リマインド', '当日リマインド'];
var COL_DAY_BEFORE = 6;
var COL_SAME_DAY   = 7;


/* ---------- 1. 申込の受付 ---------- */
function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return ok_();   // ロボット対策

  var name    = String(p.name || '').trim();
  var email   = String(p.email || '').trim();
  var date    = String(p.date || '').trim();
  var message = String(p.message || '').trim();
  if (!email || !date) return ok_();

  getSheet_().appendRow([new Date(), name, email, date, message, '', '']);

  // 申込者へ受付メール
  try {
    send_(email,
      '【NEXT STORY 無料体験会】お申し込みありがとうございます',
      name + ' さん\n\n' +
      'NEXT STORY 無料体験会へのお申し込み、ありがとうございます。\n' +
      '当日お会いできるのを楽しみにしています。\n\n' +
      info_(date) +
      '前日と当日にも、このメールアドレスへご案内をお送りします。\n\n' +
      'ゆわ');
  } catch (err) {}

  // ゆわへ通知
  MailApp.sendEmail(NOTIFY_EMAIL,
    'NEXT STORY体験会 申込（' + date + '／' + name + '）',
    'お名前：' + name + '\nメール：' + email + '\n希望日時：' + date + '\n\n今の気持ち：\n' + (message || '（なし）'));

  return ok_();
}


/* ---------- 2・3. 自動リマインド（30分ごとに自動で動きます） ---------- */
function sendReminders() {
  var sheet = getSheet_();
  var rows = sheet.getDataRange().getValues();
  var now = new Date();

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var name  = String(r[1]).trim();
    var email = String(r[2]).trim();
    var date  = String(r[3]).trim();
    if (!email || !date) continue;

    var start = parseStart_(date);
    if (!start || now >= start) continue;          // 読めない日時・終わった回はスキップ

    var applied = (r[0] instanceof Date) ? r[0] : null;
    var dayBefore = jst_(start, -1, REMIND_DAY_BEFORE_HOUR);
    var sameDay   = jst_(start, 0, REMIND_SAME_DAY_HOUR);
    var timeText  = startHour_(date);

    // 前日リマインド（前日19時〜当日18時のあいだに1回だけ）
    if (!r[COL_DAY_BEFORE - 1] && now >= dayBefore && now < sameDay && (!applied || applied < dayBefore)) {
      send_(email,
        '【明日' + timeText + '〜】NEXT STORY 無料体験会のご案内',
        name + ' さん\n\n' +
        '明日' + timeText + '、お待ちしています。\n\n' +
        info_(date) +
        'ご都合が悪くなったときは、このメールに返信してお知らせください。\n\n' +
        'ゆわ');
      sheet.getRange(i + 1, COL_DAY_BEFORE).setValue(new Date());
    }

    // 当日リマインド（当日18時〜開始までに1回だけ）
    if (!r[COL_SAME_DAY - 1] && now >= sameDay && (!applied || applied < sameDay)) {
      send_(email,
        '【今夜' + timeText + '〜】NEXT STORY 無料体験会',
        name + ' さん\n\n' +
        '今夜' + timeText + 'です。お会いできるのを楽しみにしています。\n\n' +
        info_(date) +
        'ゆわ');
      sheet.getRange(i + 1, COL_SAME_DAY).setValue(new Date());
    }
  }
}


/* ---------- 最初に1回だけ実行する ---------- */
// リマインドを30分ごとに自動チェックする設定。何回実行しても1つだけになります。
function setupReminder() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(30).create();
  getSheet_();
}

// ためし：ゆわのメールに、受付・前日・当日の3通の見本を送る
function testSendToMe() {
  var date = '2026年12月2日（水）20:00〜21:00';
  var t = startHour_(date);
  send_(NOTIFY_EMAIL, '【見本・前日】【明日' + t + '〜】NEXT STORY 無料体験会のご案内',
    'ゆわ さん\n\n明日' + t + '、お待ちしています。\n\n' + info_(date) +
    'ご都合が悪くなったときは、このメールに返信してお知らせください。\n\nゆわ');
  send_(NOTIFY_EMAIL, '【見本・当日】【今夜' + t + '〜】NEXT STORY 無料体験会',
    'ゆわ さん\n\n今夜' + t + 'です。お会いできるのを楽しみにしています。\n\n' + info_(date) + 'ゆわ');
}


/* ---------- ここから下は さわらなくてOK ---------- */
function info_(date) {
  return '■ 日時\n' + date + '\n（開始5分前から入室できます）\n\n' +
         '■ 参加方法（Zoom）\n時間になったら、こちらから入室してください。\n' +
         ZOOM_URL + '\nミーティングID：' + ZOOM_ID + '\n\n';
}

function send_(to, subject, body) {
  MailApp.sendEmail({ to: to, subject: subject, body: body, name: SENDER_NAME, replyTo: NOTIFY_EMAIL });
}

// 「2026年12月2日（水）20:00〜21:00」→ 開始の日時（日本時間）
function parseStart_(text) {
  var t = String(text).replace(/[０-９：]/g, function (c) {
    return c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
  });
  var md = t.match(/(?:(\d{4})年)?\s*(\d{1,2})月\s*(\d{1,2})日/);
  var hm = t.match(/(\d{1,2}):(\d{2})/);
  if (!md || !hm) return null;
  var y = md[1] ? Number(md[1]) : guessYear_(Number(md[2]), Number(md[3]));
  return new Date(Date.UTC(y, Number(md[2]) - 1, Number(md[3]), Number(hm[1]) - 9, Number(hm[2])));
}

// 年が書いてないときは、いちばん近い未来の年にする
function guessYear_(m, d) {
  var y = Number(Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy'));
  var c = new Date(Date.UTC(y, m - 1, d));
  if (c.getTime() < Date.now() - 60 * 24 * 3600 * 1000) y++;
  return y;
}

// 開始日の dayOffset 日後の hour 時（日本時間）
function jst_(start, dayOffset, hour) {
  var j = new Date(start.getTime() + 9 * 3600 * 1000);
  return new Date(Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate() + dayOffset, hour - 9, 0));
}

// 「20:00〜21:00」→「20時」／「19:30〜」→「19時30分」
function startHour_(text) {
  var s = parseStart_(text);
  var j = new Date(s.getTime() + 9 * 3600 * 1000);
  var h = j.getUTCHours(), m = j.getUTCMinutes();
  return h + '時' + (m ? m + '分' : '');
}

function getSheet_() {
  var ss;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.create(SHEET_NAME);
    PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  }
  var sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  return sheet;
}

function ok_() {
  return ContentService.createTextOutput('ok');
}

// 記録しているスプレッドシートのURLを、実行ログに出す
function showSheetUrl() {
  Logger.log(getSheet_().getParent().getUrl());
}
