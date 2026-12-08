/* ===== Constants & data ===== */
var KEY = 'gymPlanner.v1';
var DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
var CATS = ['Chest','Back','Shoulders','Arms','Legs','Abs','Cardio','Rest Day'];
var MUSCLES = CATS.slice(0, 7);
var TITLES = {dashboard:'Dashboard',workouts:'My Workouts',schedule:'Schedule',library:'Exercise Library',progress:'Progress',track:'Workout in progress'};
var LIB = ('Bench Press|Chest|Barbell|Intermediate|4|8;Incline Dumbbell Press|Chest|Dumbbells|Intermediate|3|10;Push-Up|Chest|Bodyweight|Beginner|3|15;Cable Fly|Chest|Cable|Beginner|3|12;' +
 'Pull-Up|Back|Pull-up bar|Advanced|3|8;Barbell Row|Back|Barbell|Intermediate|4|8;Lat Pulldown|Back|Cable|Beginner|3|10;Seated Cable Row|Back|Cable|Beginner|3|12;' +
 'Overhead Press|Shoulders|Barbell|Intermediate|4|8;Lateral Raise|Shoulders|Dumbbells|Beginner|3|15;Face Pull|Shoulders|Cable|Beginner|3|15;' +
 'Barbell Curl|Arms|Barbell|Beginner|3|10;Hammer Curl|Arms|Dumbbells|Beginner|3|12;Triceps Pushdown|Arms|Cable|Beginner|3|12;Skull Crusher|Arms|EZ bar|Intermediate|3|10;' +
 'Back Squat|Legs|Barbell|Intermediate|4|6;Romanian Deadlift|Legs|Barbell|Intermediate|3|8;Leg Press|Legs|Machine|Beginner|3|12;Walking Lunge|Legs|Dumbbells|Beginner|3|12;Calf Raise|Legs|Machine|Beginner|4|15;' +
 'Plank (30 sec hold)|Abs|Bodyweight|Beginner|3|30;Hanging Leg Raise|Abs|Pull-up bar|Advanced|3|10;Cable Crunch|Abs|Cable|Intermediate|3|15').split(';').map(function (s) {
  var a = s.split('|');
  return {name:a[0], muscle:a[1], equip:a[2], level:a[3], sets:+a[4], reps:+a[5]};
});
var state, view = 'dashboard', filter = {m:'All', q:''}, VIEWS = {}, ACT = {}, tt;

/* ===== Helpers ===== */
function $(s) { return document.querySelector(s); }
function h(tag, p, kids) {
  var e = document.createElement(tag); p = p || {};
  for (var k in p) {
    if (k === 'text') e.textContent = p[k];
    else if (k === 'class') e.className = p[k];
    else if (k.indexOf('data-') === 0 || k === 'aria-label') e.setAttribute(k, p[k]);
    else e[k] = p[k];
  }
  (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
  return e;
}
function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function toast(m) { var t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2200); }
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function monday(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function weekKey(d) { return iso(monday(d)); }
function todayIdx() { return (new Date().getDay() + 6) % 7; }
function wkById(id) { return state.workouts.filter(function (w) { return w.id === id; })[0]; }
function lab(t, el) { return h('label', {class:'f'}, [h('span', {text:t}), el]); }
function sel(opts, val) {
  var s = h('select');
  opts.forEach(function (o) {
    var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
    var op = h('option', {value:v, text:t}); if (v === val) op.selected = true; s.appendChild(op);
  });
  return s;
}
function btn(t, fn, label, cls) { return h('button', {type:'button', class:'btn ' + (cls || ''), text:t, onclick:fn, title:label || t, 'aria-label':label || t}); }
function ab(t, act, id, cls) { return h('button', {type:'button', class:'btn ' + (cls || ''), text:t, 'data-act':act, 'data-id':id || ''}); }
function bar(p) { return h('div', {class:'bar'}, [h('span', {style:'width:' + p + '%'})]); }
function empty(t, txt, label, act, id) { return h('section', {class:'card'}, [h('h3', {text:t}), h('p', {class:'muted', text:txt}), ab(label, act, id, 'primary')]); }
function stat(l, v, p) { return h('div', {class:'card stat'}, [h('span', {class:'muted', text:l}), h('strong', {text:'' + v}), p == null ? null : bar(p)]); }

/* ===== Storage ===== */
function defaults() { return {name:'Athlete', workouts:[], schedule:{}, history:[], session:null}; }
function load() {
  try {
    var s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.workouts) && Array.isArray(s.history) && s.schedule && typeof s.schedule === 'object') {
      s = Object.assign(defaults(), s);
      if (typeof s.name !== 'string' || !s.name) s.name = 'Athlete';
      if (s.session && !Array.isArray(s.session.items)) s.session = null;
      return s;
    }
  } catch (e) {}
  return defaults();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save. Browser storage is unavailable.'); } }

/* ===== Stats ===== */
function doneOn(d) { var w = weekKey(new Date()); return state.history.some(function (x) { return x.wk === w && x.day === d; }); }
function stats() {
  var planned = DAYS.filter(function (d) { var s = state.schedule[d]; return s && s.cat !== 'Rest Day'; });
  var done = planned.filter(doneOn).length;
  return {planned:planned.length, done:done, pct:planned.length ? Math.round(done / planned.length * 100) : 0};
}

/* ===== Modal ===== */
function openModal(title, body, onSave, label) {
  var box = $('#modalBox'), err = h('p', {class:'err'}); box.textContent = '';
  var form = h('form', {}, [h('h2', {text:title}), body, err, h('div', {class:'row end'}, [btn('Cancel', closeModal), h('button', {type:'submit', class:'btn primary', text:label || 'Save'})])]);
  form.onsubmit = function (e) { e.preventDefault(); var r = onSave(); if (r) err.textContent = r; else closeModal(); };
  box.appendChild(form); $('#modal').hidden = false;
  var f = box.querySelector('input,select'); if (f) f.focus();
}
function closeModal() { $('#modal').hidden = true; }

/* ===== Views ===== */
function render() {
  $('#title').textContent = TITLES[view];
  $('#date').textContent = new Date().toLocaleDateString(undefined, {weekday:'long', day:'numeric', month:'long', year:'numeric'});
  $('#avatar').textContent = state.name.charAt(0).toUpperCase();
  $('#nav-track').hidden = !state.session;
  document.querySelectorAll('.nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.id === view); });
  var m = $('#main'); m.textContent = ''; m.appendChild(VIEWS[view]());
}
function go(v) { view = v; render(); window.scrollTo(0, 0); }

VIEWS.dashboard = function () {
  var s = stats(), d = DAYS[todayIdx()], e = state.schedule[d], w = e && e.wid ? wkById(e.wid) : null, isDone = doneOn(d);
  var k = [h('h2', {text:'Today, ' + d})];
  if (state.session) k.push(h('p', {text:'In progress: ' + state.session.name}), ab('Resume workout', 'go', 'track', 'primary'));
  else if (!e) k.push(h('p', {class:'muted', text:'Nothing scheduled today.'}), ab('Plan your week', 'go', 'schedule'));
  else if (e.cat === 'Rest Day') k.push(h('p', {text:'Rest day. Recovery is part of the plan.'}));
  else {
    k.push(h('span', {class:'chip', text:isDone ? e.cat + ' (completed)' : e.cat}));
    if (w) k.push(h('p', {text:w.name + ', ' + w.exercises.length + ' exercises'}), ab(isDone ? 'Start again' : 'Start workout', 'start', w.id, 'primary'));
    else k.push(h('p', {class:'muted', text:'No workout linked yet.'}), ab('Link a workout', 'editDay', d));
  }
  var plan = h('section', {class:'card'}, [h('h2', {text:'Current plan'})]);
  DAYS.forEach(function (day) {
    var x = state.schedule[day], wo = x && x.wid ? wkById(x.wid) : null;
    plan.appendChild(h('div', {class:'line'}, [h('span', {text:day}), h('span', {class:'muted', text:(x ? (wo ? wo.name : x.cat) : 'Not planned') + (doneOn(day) ? ' (done)' : '')})]));
  });
  return h('div', {}, [
    h('div', {}, [h('h2', {text:'Welcome back, ' + state.name}), h('p', {class:'muted', text:s.planned ? 'You have ' + s.planned + ' workouts planned this week.' : 'Plan your week to get started.'})]),
    h('div', {class:'grid'}, [stat('Scheduled this week', s.planned), stat('Completed', s.done), stat('Weekly completion', s.pct + '%', s.pct)]),
    h('section', {class:'card' + (isDone ? ' done' : '')}, k), plan]);
};

VIEWS.workouts = function () {
  var box = h('div', {}, [h('div', {class:'row between'}, [h('p', {class:'muted', text:'Build routines and add them to your week.'}), ab('New workout', 'newWorkout', '', 'primary')])]);
  if (!state.workouts.length) { box.appendChild(empty('No workouts yet', 'Create your first workout, or add exercises from the library.', 'New workout', 'newWorkout')); return box; }
  var g = h('div', {class:'grid'});
  state.workouts.forEach(function (w) {
    g.appendChild(h('section', {class:'card'}, [h('h3', {text:w.name}), h('span', {class:'chip', text:w.muscle}),
      h('p', {class:'muted', text:w.exercises.map(function (x) { return x.name; }).join(', ')}),
      h('div', {class:'row'}, [ab('Start', 'start', w.id, 'primary'), ab('Edit', 'editWorkout', w.id), ab('Delete', 'delWorkout', w.id, 'danger')])]));
  });
  box.appendChild(g); return box;
};

VIEWS.schedule = function () {
  var g = h('div', {class:'grid'});
  DAYS.forEach(function (d, i) {
    var e = state.schedule[d], w = e && e.wid ? wkById(e.wid) : null, done = doneOn(d);
    var k = [h('h3', {text:d + (i === todayIdx() ? ' (today)' : '')})];
    if (!e) k.push(h('p', {class:'muted', text:'Nothing scheduled'}), ab('Add workout', 'editDay', d, 'primary'));
    else {
      k.push(h('span', {class:'chip', text:e.cat}));
      if (w) k.push(h('p', {text:w.name}), h('p', {class:'muted', text:w.exercises.length + ' exercises'}));
      if (done) k.push(h('p', {class:'muted', text:'Completed'}));
      var r = [ab('Edit', 'editDay', d), ab('Remove', 'clearDay', d, 'danger')];
      if (w && i === todayIdx() && e.cat !== 'Rest Day') r.unshift(ab('Start', 'start', w.id, 'primary'));
      k.push(h('div', {class:'row'}, r));
    }
    g.appendChild(h('section', {class:'card' + (i === todayIdx() ? ' today' : '') + (done ? ' done' : '')}, k));
  });
  return h('div', {}, [g]);
};

VIEWS.library = function () {
  var q = h('input', {type:'search', placeholder:'Search exercises', value:filter.q}), m = sel(['All'].concat(MUSCLES.slice(0, 6)), filter.m), list = h('div', {class:'grid'});
  function fill() {
    filter.q = q.value; filter.m = m.value; list.textContent = ''; var n = 0;
    LIB.forEach(function (x, i) {
      if ((filter.m !== 'All' && x.muscle !== filter.m) || x.name.toLowerCase().indexOf(filter.q.trim().toLowerCase()) < 0) return;
      n++;
      list.appendChild(h('section', {class:'card'}, [h('h3', {text:x.name}), h('span', {class:'chip', text:x.muscle}),
        h('p', {class:'muted', text:x.equip + ', ' + x.level}), h('p', {text:x.sets + ' sets x ' + x.reps + ' reps'}), ab('Add to workout', 'addLib', '' + i)]));
    });
    if (!n) list.appendChild(h('p', {class:'muted', text:'No exercises match your search.'}));
  }
  q.oninput = fill; m.onchange = fill; fill();
  return h('div', {}, [h('div', {class:'row'}, [lab('Search', q), lab('Muscle group', m)]), list]);
};

VIEWS.track = function () {
  var s = state.session;
  if (!s) return empty('No workout in progress', 'Start one from your dashboard or My Workouts.', 'My Workouts', 'go', 'workouts');
  var tot = 0, dn = 0; s.items.forEach(function (x) { tot += x.sets; dn += x.setsDone; });
  var pct = tot ? Math.round(dn / tot * 100) : 0;
  var box = h('div', {}, [h('section', {class:'card'}, [h('h2', {text:s.name}), h('p', {class:'muted', text:dn + ' of ' + tot + ' sets done (' + pct + '%)'}), bar(pct)])]);
  s.items.forEach(function (x, i) {
    var sets = h('div', {class:'sets'});
    for (var n = 1; n <= x.sets; n++) sets.appendChild(h('button', {type:'button', class:'set' + (n <= x.setsDone ? ' on' : ''), text:'' + n, 'data-act':'set', 'data-id':i + ':' + n, 'aria-label':'Set ' + n}));
    var wi = h('input', {type:'number', min:0, step:'any', value:x.weight, 'data-f':'weight', 'data-i':'' + i});
    var ri = h('input', {type:'number', min:0, value:x.repsDone, 'data-f':'repsDone', 'data-i':'' + i});
    box.appendChild(h('section', {class:'card' + (x.done ? ' done' : '')}, [h('h3', {text:x.name}),
      h('p', {class:'muted', text:x.sets + ' x ' + x.reps + ', rest ' + x.rest + 's' + (x.notes ? '. ' + x.notes : '')}), sets,
      h('div', {class:'row'}, [lab('Weight (kg)', wi), lab('Reps done', ri)]),
      ab(x.done ? 'Completed' : 'Mark completed', 'done', '' + i, x.done ? 'on' : '')]));
  });
  box.appendChild(h('div', {class:'row end'}, [ab('Cancel workout', 'cancel', '', 'danger'), ab('Finish workout', 'finish', '', 'primary')]));
  return box;
};

VIEWS.progress = function () {
  var hs = state.history, st = stats(), sets = hs.reduce(function (a, x) { return a + x.sets; }, 0);
  var box = h('div', {}, [h('div', {class:'grid'}, [stat('Workouts completed', hs.length), stat('Total sets completed', sets), stat('This week', st.done + ' of ' + st.planned, st.pct)])]);
  var wk = h('section', {class:'card'}, [h('h2', {text:'Weekly consistency'})]);
  for (var i = 0; i < 4; i++) {
    var d = monday(new Date()); d.setDate(d.getDate() - 7 * i);
    var k = iso(d), days = {}; hs.forEach(function (x) { if (x.wk === k) days[x.day] = 1; });
    var n = Object.keys(days).length, p = st.planned ? Math.min(100, Math.round(n / st.planned * 100)) : (n ? 100 : 0);
    wk.appendChild(h('div', {}, [h('div', {class:'row between'}, [h('span', {text:i ? 'Week of ' + d.toLocaleDateString(undefined, {day:'numeric', month:'short'}) : 'This week'}), h('span', {class:'muted', text:n + (n === 1 ? ' workout' : ' workouts')})]), bar(p)]));
  }
  box.appendChild(wk);
  var hist = h('section', {class:'card'}, [h('h2', {text:'Exercise completion history'})]);
  if (!hs.length) hist.appendChild(h('p', {class:'muted', text:'Finished workouts will show up here.'}));
  hs.slice(-8).reverse().forEach(function (x) {
    var det = h('details', {}, [h('summary', {text:x.done + ' of ' + x.total + ' exercises, ' + x.sets + ' sets'})]);
    x.items.forEach(function (it) { det.appendChild(h('div', {class:'line'}, [h('span', {text:it.name}), h('span', {class:'muted', text:it.setsDone + '/' + it.sets + ' sets' + (it.weight ? ', ' + it.weight + ' kg' : '') + (it.repsDone ? ', ' + it.repsDone + ' reps' : '')})])); });
    hist.appendChild(h('div', {}, [h('div', {class:'row between'}, [h('strong', {text:x.name}), h('span', {class:'muted', text:x.day + ', ' + x.date})]), bar(Math.round(x.done / x.total * 100)), det]));
  });
  box.appendChild(hist);
  box.appendChild(h('div', {class:'row end'}, [ab('Reset all data', 'reset', '', 'danger')]));
  return box;
};

/* ===== Builders (modals) ===== */
function workoutModal(id) {
  var w = id ? wkById(id) : null, draft = w ? JSON.parse(JSON.stringify(w)) : {id:uid(), name:'', muscle:'Chest', exercises:[]};
  var name = h('input', {type:'text', value:draft.name, maxLength:40, placeholder:'e.g. Push day'}), muscle = sel(MUSCLES, draft.muscle), list = h('div', {class:'exlist'});
  var pick = sel([['', 'Add from library...']].concat(LIB.map(function (x, i) { return ['' + i, x.name + ' (' + x.muscle + ')']; })), '');
  function move(i, d) { var j = i + d, a = draft.exercises; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; draw(); }
  function draw() {
    list.textContent = '';
    if (!draft.exercises.length) list.appendChild(h('p', {class:'muted', text:'No exercises yet. Add one from the library or create a custom one.'}));
    draft.exercises.forEach(function (x, i) {
      function bind(k, type, ph) { var el = h('input', {type:type, value:x[k], placeholder:ph || ''}); if (type === 'number') el.min = 0; el.oninput = function () { x[k] = el.value; }; return el; }
      list.appendChild(h('div', {class:'xrow'}, [bind('name', 'text', 'Exercise name'),
        h('div', {class:'row'}, [lab('Sets', bind('sets', 'number')), lab('Reps', bind('reps', 'number')), lab('Rest (s)', bind('rest', 'number'))]),
        bind('notes', 'text', 'Notes (optional)'),
        h('div', {class:'row end'}, [btn('Up', function () { move(i, -1); }, 'Move up'), btn('Down', function () { move(i, 1); }, 'Move down'),
          btn('Remove', function () { draft.exercises.splice(i, 1); draw(); }, 'Remove exercise', 'danger')])]));
    });
  }
  pick.onchange = function () {
    if (pick.value === '') return;
    var l = LIB[+pick.value]; draft.exercises.push({id:uid(), name:l.name, sets:l.sets, reps:l.reps, rest:60, notes:''}); pick.value = ''; draw();
  };
  draw();
  var body = h('div', {class:'exlist'}, [lab('Workout name', name), lab('Target muscle group', muscle), h('h3', {text:'Exercises'}), list,
    h('div', {class:'row'}, [lab('Library', pick), btn('Add custom exercise', function () { draft.exercises.push({id:uid(), name:'', sets:3, reps:10, rest:60, notes:''}); draw(); })])]);
  openModal(w ? 'Edit workout' : 'New workout', body, function () {
    var n = name.value.trim(); if (!n) return 'Give the workout a name.';
    if (!draft.exercises.length) return 'Add at least one exercise.';
    var out = [];
    for (var i = 0; i < draft.exercises.length; i++) {
      var x = draft.exercises[i], s = parseInt(x.sets, 10), r = parseInt(x.reps, 10), t = parseInt(x.rest, 10);
      if (!String(x.name).trim()) return 'Exercise ' + (i + 1) + ' needs a name.';
      if (!(s >= 1 && s <= 99) || !(r >= 1 && r <= 999) || !(t >= 0 && t <= 600)) return 'Check sets, reps and rest for "' + x.name + '".';
      out.push({id:x.id || uid(), name:String(x.name).trim(), sets:s, reps:r, rest:t, notes:String(x.notes || '').trim()});
    }
    draft.name = n; draft.muscle = muscle.value; draft.exercises = out;
    if (w) state.workouts[state.workouts.indexOf(w)] = draft; else state.workouts.push(draft);
    save(); toast(w ? 'Workout updated' : 'Workout created'); render(); return null;
  });
}
function dayModal(day) {
  var e = state.schedule[day] || {cat:'Chest', wid:''};
  var cat = sel(CATS, e.cat), ws = sel([['', 'No workout linked']].concat(state.workouts.map(function (w) { return [w.id, w.name + ' (' + w.muscle + ')']; })), e.wid || '');
  ws.onchange = function () { var w = wkById(ws.value); if (w) cat.value = w.muscle; };
  openModal(day, h('div', {class:'exlist'}, [lab('Category', cat), lab('Workout', ws), h('p', {class:'muted', text:'Create workouts in My Workouts, then link them here.'})]), function () {
    if (cat.value === 'Rest Day' && ws.value) return 'A rest day cannot have a workout linked.';
    state.schedule[day] = {cat:cat.value, wid:ws.value}; save(); toast('Schedule updated'); render(); return null;
  });
}

/* ===== Actions ===== */
function startWorkout(id) {
  var w = wkById(id);
  if (!w || !w.exercises.length) { toast('Add exercises to this workout first'); return; }
  if (state.session && !confirm('Replace the workout already in progress?')) return;
  state.session = {wid:w.id, name:w.name, items:w.exercises.map(function (x) { return {name:x.name, sets:x.sets, reps:x.reps, rest:x.rest, notes:x.notes, setsDone:0, weight:'', repsDone:'', done:false}; })};
  save(); go('track');
}
ACT.go = function (v) { go(v); };
ACT.start = startWorkout;
ACT.newWorkout = function () { workoutModal(); };
ACT.editWorkout = function (id) { workoutModal(id); };
ACT.delWorkout = function (id) {
  var w = wkById(id); if (!w || !confirm('Delete "' + w.name + '"? This cannot be undone.')) return;
  state.workouts = state.workouts.filter(function (x) { return x.id !== id; });
  for (var d in state.schedule) if (state.schedule[d].wid === id) state.schedule[d].wid = '';
  save(); toast('Workout deleted'); render();
};
ACT.editDay = function (d) { dayModal(d); };
ACT.clearDay = function (d) { if (confirm('Remove ' + d + "'s workout from the schedule?")) { delete state.schedule[d]; save(); toast('Removed from schedule'); render(); } };
ACT.addLib = function (i) {
  var l = LIB[+i], ws = state.workouts;
  var s = sel([['new', 'New workout']].concat(ws.map(function (w) { return [w.id, w.name]; })), ws.length ? ws[0].id : 'new');
  openModal('Add ' + l.name, lab('Add to', s), function () {
    var ex = {id:uid(), name:l.name, sets:l.sets, reps:l.reps, rest:60, notes:''};
    if (s.value === 'new') state.workouts.push({id:uid(), name:l.name + ' workout', muscle:l.muscle, exercises:[ex]}); else wkById(s.value).exercises.push(ex);
    save(); toast(l.name + ' added'); return null;
  }, 'Add');
};
ACT.set = function (id) {
  var p = id.split(':'), x = state.session.items[+p[0]], n = +p[1];
  x.setsDone = n === x.setsDone ? n - 1 : n; x.done = x.setsDone >= x.sets; save(); render();
};
ACT.done = function (id) {
  var x = state.session.items[+id]; x.done = !x.done; x.setsDone = x.done ? x.sets : Math.max(0, x.sets - 1); save(); render();
};
ACT.finish = function () {
  var s = state.session, dn = s.items.filter(function (x) { return x.done; }).length, now = new Date();
  if (dn < s.items.length && !confirm('Some exercises are not completed. Finish anyway?')) return;
  state.history.push({id:uid(), date:iso(now), wk:weekKey(now), day:DAYS[todayIdx()], name:s.name,
    sets:s.items.reduce(function (a, x) { return a + x.setsDone; }, 0), done:dn, total:s.items.length,
    items:s.items.map(function (x) { return {name:x.name, sets:x.sets, setsDone:x.setsDone, weight:x.weight, repsDone:x.repsDone}; })});
  state.session = null; save(); toast('Workout completed. Nice work!'); go('progress');
};
ACT.cancel = function () { if (confirm('Discard this workout? Your logged sets will be lost.')) { state.session = null; save(); go('dashboard'); } };
ACT.reset = function () { if (confirm('Delete all workouts, schedule and history? This cannot be undone.')) { state = defaults(); save(); toast('All data cleared'); go('dashboard'); } };
ACT.profile = function () {
  var n = h('input', {type:'text', value:state.name, maxLength:30});
  openModal('Your name', lab('Display name', n), function () { var v = n.value.trim(); if (!v) return 'Enter a name.'; state.name = v; save(); render(); return null; });
};

/* ===== Events & init ===== */
document.addEventListener('click', function (ev) {
  var t = ev.target.closest('[data-act]'); if (!t || !ACT[t.dataset.act]) return;
  ACT[t.dataset.act](t.dataset.id, t);
});
document.addEventListener('change', function (ev) {
  var t = ev.target, f = t.dataset && t.dataset.f;
  if (f && state.session) { state.session.items[+t.dataset.i][f] = t.value; save(); }
});
$('#modal').addEventListener('click', function (ev) { if (ev.target === this) closeModal(); });
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });
state = load();
render();
