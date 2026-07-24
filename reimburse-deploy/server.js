const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ===== JSON file storage =====
const DATA_FILE = path.join(__dirname, 'data.json');

function readDB() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch (e) {
    return { reimbursements: [], employees: [], settings: { approver1: '', approver2: '' } };
  }
}

function writeDB(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

// ===== API: Reimbursements =====
app.get('/api/reimbursements', (req, res) => {
  const db = readDB();
  res.json(db.reimbursements || []);
});

app.post('/api/reimbursements', (req, res) => {
  const db = readDB();
  const record = req.body;
  record.id = record.id || ('R' + Date.now());
  record.createdAt = record.createdAt || new Date().toISOString();
  db.reimbursements = db.reimbursements || [];
  db.reimbursements.push(record);
  writeDB(db);
  res.json({ ok: true, record });
});

app.put('/api/reimbursements/:id', (req, res) => {
  const db = readDB();
  db.reimbursements = db.reimbursements || [];
  const idx = db.reimbursements.findIndex(function (r) { return r.id === req.params.id; });
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  Object.assign(db.reimbursements[idx], req.body);
  writeDB(db);
  res.json({ ok: true, record: db.reimbursements[idx] });
});

app.delete('/api/reimbursements/:id', (req, res) => {
  const db = readDB();
  db.reimbursements = db.reimbursements || [];
  db.reimbursements = db.reimbursements.filter(function (r) { return r.id !== req.params.id; });
  writeDB(db);
  res.json({ ok: true });
});

// ===== API: Employees =====
app.get('/api/employees', (req, res) => {
  const db = readDB();
  res.json(db.employees || []);
});

app.post('/api/employees', (req, res) => {
  const db = readDB();
  db.employees = db.employees || [];
  var emp = req.body;
  if (db.employees.some(function (e) { return e.name === emp.name; })) {
    return res.status(400).json({ error: '该姓名已注册' });
  }
  db.employees.push(emp);
  // 第一个员工自动成为管理员
  if (db.employees.length === 1) {
    db.settings = db.settings || { approver1: '', approver2: '' };
    db.settings.approver1 = emp.name;
    db.settings.approver2 = emp.name;
  }
  writeDB(db);
  res.json({ ok: true, employee: emp, settings: db.settings });
});

app.delete('/api/employees/:name', (req, res) => {
  const db = readDB();
  db.employees = db.employees || [];
  db.employees = db.employees.filter(function (e) { return e.name !== req.params.name; });
  writeDB(db);
  res.json({ ok: true });
});

app.put('/api/employees/:name', (req, res) => {
  const db = readDB();
  db.employees = db.employees || [];
  var idx = db.employees.findIndex(function (e) { return e.name === req.params.name; });
  if (idx < 0) return res.status(404).json({ error: 'not found' });
  db.employees[idx] = Object.assign({}, db.employees[idx], req.body);
  // 如果改名了，同步更新设置和报销记录中的名字
  if (req.body.name && req.body.name !== req.params.name) {
    if (db.settings.approver1 === req.params.name) db.settings.approver1 = req.body.name;
    if (db.settings.approver2 === req.params.name) db.settings.approver2 = req.body.name;
    (db.reimbursements || []).forEach(function (r) {
      if (r.employeeName === req.params.name) r.employeeName = req.body.name;
    });
  }
  writeDB(db);
  res.json({ ok: true, employee: db.employees[idx], settings: db.settings });
});

// ===== API: Settings =====
app.get('/api/settings', (req, res) => {
  const db = readDB();
  var defaults = { approver1: '', approver2: '' };
  res.json(Object.assign(defaults, db.settings || {}));
});

app.put('/api/settings', (req, res) => {
  const db = readDB();
  db.settings = req.body;
  writeDB(db);
  res.json({ ok: true, settings: db.settings });
});

// ===== Fallback to index.html =====
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('Reimburse server running on port ' + PORT);
});
