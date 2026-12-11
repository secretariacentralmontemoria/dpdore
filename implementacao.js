/* =====================================================================
   DPDORE — Implementação dos planeamentos (V10.1)
   Carregado DEPOIS de js/app.js (usa os módulos globais UI, Auth, Store,
   Table, Crud, CustomFields, App…). Acrescenta aos registos de
   planeamento: estado da implementação, data, semana (automática),
   quem implementou, observações e os campos adicionais definidos pelo
   administrador. Também fornece a matriz «planeado vs implementado».
   ===================================================================== */
'use strict';

const PlanImpl = {
  /** Estados possíveis da implementação (vazio = «sem registo»). */
  STATES: ['IMPLEMENTADO', 'EM IMPLEMENTAÇÃO', 'NÃO IMPLEMENTADO', 'STANDBY', 'CANCELADO'],
  /** Cor da etiqueta de cada estado (classes de UI.tag). */
  TAGS: { 'IMPLEMENTADO': 'ok', 'EM IMPLEMENTAÇÃO': 'warn', 'NÃO IMPLEMENTADO': 'bad', 'STANDBY': 'warn', 'CANCELADO': 'bad' },
  /** Chaves gravadas em cada registo (definidas em app.js: PLAN_IMPL_KEYS). */
  K: { state: PLAN_IMPL_KEYS[0], date: PLAN_IMPL_KEYS[1], week: PLAN_IMPL_KEYS[2], by: PLAN_IMPL_KEYS[3], obs: PLAN_IMPL_KEYS[4] },

  /** Semana ISO 8601 de uma data (1–53). */
  isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  },
  /** «W 44» a partir de uma data; '' se a data for inválida. */
  weekLabel(iso) { const d = parseDate(iso); return d ? `W ${PlanImpl.isoWeek(d)}` : ''; },
  /** Semana da implementação: a gravada ou, se faltar, a calculada pela data. */
  weekOf(r) { return clean(r?.[PlanImpl.K.week], 20) || PlanImpl.weekLabel(r?.[PlanImpl.K.date]); },
  stateOf(r) { return clean(r?.[PlanImpl.K.state], 40); },
  isDone(r) { return PlanImpl.stateOf(r) === 'IMPLEMENTADO'; },
  /** Dias entre a solicitação e a implementação (null se não houver ambas as datas). */
  days(r) {
    const a = parseDate(r?.['DATA SOLICITAÇÃO']), b = parseDate(r?.[PlanImpl.K.date]);
    return a && b ? Math.round((b - a) / 864e5) : null;
  },
  tag(r) { const s = PlanImpl.stateOf(r); return s ? UI.tag(s, { [s]: PlanImpl.TAGS[s] || 'info' }) : '<span class="muted">sem registo</span>'; },

  /** Campos do formulário (UI.form) — a semana não aparece: é calculada. */
  fields() {
    const K = PlanImpl.K;
    return [
      { key: K.state, label: 'Estado da implementação', type: 'select', options: PlanImpl.STATES, emptyLabel: 'Sem registo' },
      { key: K.date, label: 'Data da implementação', type: 'date', help: 'Preencha ao marcar como IMPLEMENTADO. A semana é calculada automaticamente.' },
      { key: K.by, label: 'Implementado por', type: 'datalist', options: () => DB.lists.survey['RESPONSÁVEL'] || [] },
      { key: K.obs, label: 'Observações', type: 'textarea', full: true }
    ];
  },

  /**
   * Valida e normaliza os valores do formulário antes de gravar (Crud.edit → validate).
   * Devolve uma mensagem de erro ou '' (e altera v: semana, texto limpo, campos adicionais).
   */
  validate(v) {
    const K = PlanImpl.K;
    const state = clean(v[K.state], 40);
    if (state && !PlanImpl.STATES.includes(state)) return 'Estado de implementação inválido.';
    const d = clean(v[K.date], 20);
    if (d && !parseDate(d)) return 'A data da implementação é inválida.';
    if (state === 'IMPLEMENTADO' && !d) return 'Indique a data da implementação (estado IMPLEMENTADO).';
    const sol = parseDate(v['DATA SOLICITAÇÃO']);
    if (d && sol && toISO(parseDate(d)) < toISO(sol)) return 'A data da implementação não pode ser anterior à data de solicitação.';
    v[K.state] = d && !state ? 'IMPLEMENTADO' : state; // data preenchida sem estado ⇒ implementado
    v[K.date] = d;
    v[K.week] = d ? PlanImpl.weekLabel(d) : '';
    v[K.by] = clean(v[K.by], 80).toUpperCase();
    v[K.obs] = clean(v[K.obs], 2000);
    const cfe = CustomFields.check('planning', v); if (cfe) return cfe;
    Object.assign(v, CustomFields.pick('planning', v));
    return '';
  },

  /** Colunas extra da tabela de registos (implementação + campos adicionais). */
  columns() {
    const K = PlanImpl.K;
    return [
      { key: K.state, label: 'Implementação', render: (r) => PlanImpl.tag(r) },
      { key: K.date, label: 'Data implementação', render: (r) => esc(fmtDate(r[K.date])) },
      { key: K.week, label: 'Semana impl.', render: (r) => esc(PlanImpl.weekOf(r)) },
      { key: 'dias_impl', label: 'Dias até implementar', num: true, sortValue: (r) => PlanImpl.days(r) ?? -1, render: (r) => { const n = PlanImpl.days(r); return n === null ? '' : fmtInt(n); } },
      ...CustomFields.list('planning').map((f) => ({ key: f.key, label: f.label,
        render: (r) => esc(f.type === 'checkbox' ? (r[f.key] ? 'Sim' : 'Não') : f.type === 'date' ? fmtDate(r[f.key]) : (r[f.key] ?? '')) }))
    ];
  },

  /** Linha para exportação: campos adicionais com o nome legível e semana calculada. */
  exportRow(r) {
    const out = {};
    Object.keys(r).filter((k) => !k.startsWith('cf_')).forEach((k) => { out[k] = r[k]; });
    out[PlanImpl.K.week] = PlanImpl.weekOf(r);
    const n = PlanImpl.days(r); if (n !== null) out['DIAS ATÉ IMPLEMENTAR'] = n;
    return Object.assign(out, CustomFields.flat('planning', r));
  },

  /** KPIs: implementados e taxa de implementação sobre os registos filtrados. */
  kpis(rows) {
    const done = rows.filter(PlanImpl.isDone).length; const total = rows.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return `${App.kpi('Implementados', fmtInt(done), done ? 'ok' : '')}${App.kpi('Taxa de implementação', `${pct}%`, pct >= 80 ? 'ok' : pct >= 50 ? 'warn' : 'bad')}`;
  },

  /** Matriz por responsável: planeados vs estado da implementação. */
  matrix(rows) {
    const by = new Map();
    rows.forEach((r) => {
      const k = clean(r['RESPONSÁVEL'], 60) || '(sem responsável)';
      const o = by.get(k) || { n: 0, c: {} }; o.n++;
      const s = PlanImpl.stateOf(r) || ''; o.c[s] = (o.c[s] || 0) + 1; by.set(k, o);
    });
    const names = sortPt([...by.keys()]);
    const cols = [...PlanImpl.STATES, ''];
    const tot = { n: 0, c: {} };
    const body = names.map((k) => {
      const o = by.get(k); tot.n += o.n; cols.forEach((s) => { tot.c[s] = (tot.c[s] || 0) + (o.c[s] || 0); });
      const p = o.n ? Math.round(((o.c.IMPLEMENTADO || 0) / o.n) * 100) : 0;
      return `<tr><th scope="row">${esc(k)}</th><td class="num">${fmtInt(o.n)}</td>${cols.map((s) => `<td class="num">${fmtInt(o.c[s] || 0)}</td>`).join('')}<td class="num"><b>${p}%</b></td></tr>`;
    }).join('');
    const tp = tot.n ? Math.round(((tot.c.IMPLEMENTADO || 0) / tot.n) * 100) : 0;
    return `<div class="table-wrap"><table><caption class="sr-only">Planeados e estado da implementação por responsável</caption>
      <thead><tr><th scope="col">Responsável</th><th scope="col" class="num">Planeados</th>${cols.map((s) => `<th scope="col" class="num">${esc(s || 'Sem registo')}</th>`).join('')}<th scope="col" class="num">% implementados</th></tr></thead>
      <tbody>${body || '<tr><td colspan="9" class="muted">Sem registos.</td></tr>'}</tbody>
      <tfoot><tr><th scope="row">Total</th><td class="num">${fmtInt(tot.n)}</td>${cols.map((s) => `<td class="num">${fmtInt(tot.c[s] || 0)}</td>`).join('')}<td class="num"><b>${tp}%</b></td></tr></tfoot></table></div>`;
  },
  matrixPanel(rows) {
    return `<section class="panel mt-16" aria-labelledby="pl_mx_t"><div class="panel-head"><h3 id="pl_mx_t">Planeado vs implementado, por responsável</h3></div>${PlanImpl.matrix(rows)}</section>`;
  },

  /** Gráficos do estado da implementação (chamado por Planning.charts). */
  charts(rows) {
    chartCount('pl_impl', 'Estado da implementação', rows, PlanImpl.K.state, { type: 'doughnut', mod: 'planning' });
    chartCount('pl_impl_resp', 'Implementados por responsável', rows.filter(PlanImpl.isDone), 'RESPONSÁVEL', { mod: 'planning' });
  },
  chartCards() { return `${Charts.card('pl_impl', 'Estado da implementação')}${Charts.card('pl_impl_resp', 'Implementados por responsável')}`; }
};

/* ---- Acções (botões da aba Planeamentos) ---- */
Object.assign(App.actions, {
  /** Administrador: definir/editar/remover campos adicionais dos registos de planeamento. */
  'plan-fields': () => CustomFields.manage('planning', 'Campos adicionais — planeamentos', () => App.rerender()),

  /** Marca os registos seleccionados como implementados (ou outro estado), com data e responsável. */
  'plan-mark-impl': () => Auth.guard('planning', 'edit', () => {
    const ids = Table.selected('planning');
    if (!ids.length) { UI.toast('Seleccione registos na tabela.', 'warn'); return; }
    const K = PlanImpl.K;
    UI.form({
      title: `Implementação de ${UI.plural(ids.length, 'registo', 'registos')}`, size: 'narrow',
      fields: PlanImpl.fields().map((f) => (f.key === K.state ? { ...f, required: true } : f)),
      values: { [K.state]: 'IMPLEMENTADO', [K.date]: todayISO() },
      onSubmit: (v) => {
        const recs = DB.planning.filter((r) => ids.includes(r._id));
        for (const r of recs) {
          const t = { ...r, [K.state]: v[K.state], [K.date]: v[K.date], [K.by]: v[K.by] || r[K.by] || '', [K.obs]: v[K.obs] || r[K.obs] || '' };
          const err = PlanImpl.validate(t);
          if (err) return `${r.ID}: ${err}`;
        }
        recs.forEach((r) => {
          Object.assign(r, { [K.state]: clean(v[K.state], 40), [K.date]: clean(v[K.date], 20), [K.week]: PlanImpl.weekLabel(v[K.date]) });
          if (v[K.by]) r[K.by] = clean(v[K.by], 80).toUpperCase();
          if (v[K.obs]) r[K.obs] = clean(v[K.obs], 2000);
        });
        Table.state('planning').sel.clear();
        Store.log(`Implementação registada em ${recs.length} planeamentos`, 'planning'); Store.save(); App.rerender();
        UI.toast(`${UI.plural(recs.length, 'registo actualizado', 'registos actualizados')}.`); return true;
      }
    });
  })
});
