---
layout: null
---
{% capture model %}{% include_relative assets/model.js %}{% endcapture %}
{{ model | replace: 'export ', '' }}

// The shared model contains only JSON data. Scriptable lacks the browser's structuredClone.
const structuredClone = value => JSON.parse(JSON.stringify(value));
const key = 'eitronic.accountability.github';
const reminderId = 'eitronic.accountability.daily';
const endpoint = '/repos/eitronic/accountability-data/contents/public.json';
const identity = {name:'eitronic',email:'eitronic@users.noreply.github.com'};
let credential, data, sha, day;
let saving = false;

async function github(path, body) {
  const request = new Request('https://api.github.com' + path);
  request.onRedirect = () => null;
  request.timeoutInterval = 20;
  request.headers = {
    Authorization: 'Bearer ' + credential,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache'
  };
  if (body) {
    request.method = 'PUT';
    request.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await request.loadString();
  } catch {
    throw Error('Could not reach GitHub. Reopen the checklist to verify your last change.');
  }
  const code = request.response.statusCode;
  if (code === 401) {
    if (Keychain.contains(key)) Keychain.remove(key);
    throw Error('GitHub rejected the credential. Reopen the checklist to replace it.');
  }
  if (code === 409 || code === 422) {
    throw Error('Your change could not be saved. Reopen the checklist for the latest records.');
  }
  if (code < 200 || code >= 300) {
    throw Error('GitHub returned ' + code + '. Check repository access or try again later.');
  }
  try {
    return JSON.parse(response);
  } catch {
    throw Error('GitHub returned an unreadable response. Reopen the checklist to verify.');
  }
}

async function setup() {
  const alert = new Alert();
  alert.title = 'Connect your checklist';
  alert.message = 'Enter the dedicated GitHub token for accountability-data. Scriptable stores it in Keychain.';
  alert.addSecureTextField('Fine-grained GitHub token');
  alert.addAction('Connect');
  alert.addCancelAction('Cancel');
  if (await alert.presentAlert() === -1) return false;
  credential = alert.textFieldValue(0).trim();
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(credential)) {
    throw Error('Enter a fine-grained GitHub token.');
  }
  const owner = await github('/user');
  if (owner.id !== 365788686 || owner.login !== 'eitronic') throw Error('Use the owner’s GitHub account.');
  await load();
  Keychain.set(key, credential);
  return true;
}

async function load() {
  const file = await github(endpoint + '?ref=main');
  if (file.encoding !== 'base64' || !file.sha) throw Error('Unexpected public data file.');
  const raw = Data.fromBase64String(file.content.replace(/\s/g, '')).toRawString('UTF-8');
  data = validate(JSON.parse(raw));
  sha = file.sha;
  day = today();
}

async function save(id, status) {
  if (day !== today()) throw Error('It is a new day in New York. Reopen to check in for today.');
  const next = apply(data, {type:'record', id, date:day, status});
  const content = Data.fromString(JSON.stringify(next) + '\n').toBase64String();
  if (content.length > 1266664) throw Error('The public data file is near its size limit.');
  const result = await github(endpoint, {
    branch:'main', sha, content, message:'Update public record', author:identity, committer:identity
  });
  if (!result.content?.sha) throw Error('Save unconfirmed. Reopen the checklist to verify.');
  data = next;
  sha = result.content.sha;
}

async function setReminder() {
  const picker = new DatePicker();
  const evening = new Date();
  evening.setHours(21, 0, 0, 0);
  picker.initialDate = evening;
  const time = await picker.pickTime();
  if (!time) return;
  const reminder = new Notification();
  reminder.identifier = reminderId;
  reminder.title = 'Did you do it today?';
  reminder.body = 'Tap to check off today’s commitments.';
  reminder.openURL = URLScheme.forRunningScript();
  reminder.sound = 'default';
  reminder.setDailyTrigger(time.getHours(), time.getMinutes(), true);
  await reminder.schedule();
}

function show(table, message, disabled = false) {
  table.removeAllRows();
  function row(title, subtitle, action) {
    const item = new UITableRow();
    item.height = 58;
    item.addText(title, subtitle);
    if (action && !disabled) {
      item.dismissOnSelect = false;
      item.onSelect = action;
    }
    table.addRow(item);
  }
  row('Daily check-in', message || day + ' · New York');
  const commitments = data.commitments.filter(c => scheduled(c, day));
  const {status} = report(data, day);
  if (!commitments.length) row('Nothing scheduled today', '');
  for (const commitment of commitments) {
    const done = status(commitment, day) === 'done';
    row((done ? '☑  ' : '☐  ') + commitment.label, done ? 'Completed' : 'Tap to mark complete', async () => {
      if (saving) return;
      saving = true;
      try {
        show(table, 'Saving…', true);
        await save(commitment.id, done ? 'unknown' : 'done');
        show(table, 'Saved · ' + day);
      } catch (error) {
        show(table, error.message, true);
        await explain(error.message);
      } finally {
        saving = false;
      }
    });
  }
  row('Set daily reminder', 'Choose a time on this iPhone', async () => {
    if (saving) return;
    saving = true;
    try {
      await setReminder();
    } catch {
      await explain('Could not set the reminder. Check that Scriptable notifications are enabled.');
    } finally {
      saving = false;
    }
  });
  table.reload();
}

async function explain(message) {
  const alert = new Alert();
  alert.title = 'Daily check-in';
  alert.message = message;
  alert.addAction('OK');
  await alert.presentAlert();
}

try {
  if (Keychain.contains(key)) {
    credential = Keychain.get(key);
    await load();
  } else {
    await setup();
  }
  if (data) {
    const table = new UITable();
    table.showSeparators = true;
    show(table);
    await table.present();
  }
} catch (error) {
  await explain(error.message);
}
Script.complete();
