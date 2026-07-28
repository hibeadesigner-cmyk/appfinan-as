import React, { useState, useEffect, useMemo } from 'react';

/* =========================================================
   TOKENS
========================================================= */
const COLORS = {
  bg: '#F3F6F8',
  sidebarBg: '#0A1F17',
  sidebarActive: '#123729',
  sidebarBorder: 'rgba(255,255,255,0.08)',
  card: '#FFFFFF',
  border: '#E7EBF0',
  text: '#0F172A',
  textMuted: '#64748B',
  textFaint: '#98A2B3',
  green: '#0E9F6E',
  greenDark: '#0A7A56',
  greenLight: '#E3F9EE',
  greenBg: '#ECFDF5',
  red: '#DC2626',
  redLight: '#FEF2F2',
  amber: '#B45309',
  amberBg: '#FFFBEB',
  shadow: '0 1px 2px rgba(15,23,42,0.04), 0 6px 20px rgba(15,23,42,0.06)',
};

const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const MONTHS_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

const INCOME_CATEGORIES = [
  { name: 'Salário', emoji: '💰' },
  { name: 'Freelance', emoji: '💻' },
  { name: 'Investimentos', emoji: '📈' },
  { name: 'Presente', emoji: '🎁' },
  { name: 'Outros', emoji: '📌' },
];
const EXPENSE_CATEGORIES = [
  { name: 'Alimentação', emoji: '🍔' },
  { name: 'Moradia', emoji: '🏠' },
  { name: 'Transporte', emoji: '🚗' },
  { name: 'Saúde', emoji: '💊' },
  { name: 'Lazer', emoji: '🎮' },
  { name: 'Educação', emoji: '📚' },
  { name: 'Compras', emoji: '🛍️' },
  { name: 'Assinaturas', emoji: '📱' },
  { name: 'Outros', emoji: '📦' },
];
const CARD_COLOR_PRESETS = ['#0E9F6E', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#0891B2', '#475569', '#B91C1C'];

/* =========================================================
   HELPERS
========================================================= */
let idSeed = 1;
function genId(prefix) { idSeed += 1; return `${prefix}_${Date.now().toString(36)}_${idSeed}`; }

function formatBRL(v) {
  const n = Number(v) || 0;
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
function pad(n) { return String(n).padStart(2, '0'); }
function mkDate(y, m, d) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}
function addMonths(year, month, day, n) {
  const total = month + n;
  const newYear = year + Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12;
  const daysInMonth = new Date(newYear, newMonth + 1, 0).getDate();
  return { year: newYear, month: newMonth, day: Math.min(day, daysInMonth) };
}
function shade(hex, percent) {
  let r = parseInt(hex.slice(1, 3), 16);
  let g = parseInt(hex.slice(3, 5), 16);
  let b = parseInt(hex.slice(5, 7), 16);
  r = Math.min(255, Math.max(0, Math.round(r + (percent / 100) * 255)));
  g = Math.min(255, Math.max(0, Math.round(g + (percent / 100) * 255)));
  b = Math.min(255, Math.max(0, Math.round(b + (percent / 100) * 255)));
  return `rgb(${r},${g},${b})`;
}
function makeGradient(base) {
  return `linear-gradient(135deg, ${shade(base, 20)} 0%, ${base} 55%, ${shade(base, -32)} 100%)`;
}
function buildInstallments(purchase) {
  const { year, month, day } = parseDate(purchase.purchaseDate);
  const base = Math.floor((purchase.amount / purchase.installments) * 100) / 100;
  const list = [];
  let acc = 0;
  for (let i = 0; i < purchase.installments; i++) {
    let value;
    if (i === purchase.installments - 1) value = Math.round((purchase.amount - acc) * 100) / 100;
    else { value = base; acc += base; }
    const d = addMonths(year, month, day, i);
    list.push({
      id: `${purchase.id}_${i}`, purchaseId: purchase.id, cardId: purchase.cardId,
      description: purchase.description, category: purchase.category, emoji: purchase.emoji,
      installmentNumber: i + 1, totalInstallments: purchase.installments, value,
      year: d.year, month: d.month, day: d.day,
    });
  }
  return list;
}

const todayP = parseDate(new Date().toISOString().slice(0, 10));

/* =========================================================
   LOCALSTORAGE HELPERS
   Funciona normalmente em um projeto React fora do Claude.ai
   (Vite, Next.js, Create React App etc). Cada chave guarda um
   pedaço dos dados do app em formato JSON.
========================================================= */
const STORAGE_PREFIX = 'financas_app_';

function loadFromStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('Erro ao ler localStorage:', e);
    return fallback;
  }
}

function saveToStorage(key, value) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.error('Erro ao salvar no localStorage:', e);
  }
}

/* =========================================================
   SEED DATA
========================================================= */
function buildSeed() {
  const cards = [
    { id: genId('card'), name: 'Nubank Ultravioleta', limit: 8000, color: '#7C3AED' },
    { id: genId('card'), name: 'Inter Gold', limit: 5000, color: '#EA580C' },
  ];
  const m1 = addMonths(todayP.year, todayP.month, 5, -2);
  const m2 = addMonths(todayP.year, todayP.month, 5, -1);
  const m0 = addMonths(todayP.year, todayP.month, 5, 0);

  const transactions = [
    { id: genId('tx'), type: 'income', description: 'Salário', amount: 5400, category: 'Salário', emoji: '💰', date: mkDate(m0.year, m0.month, 5) },
    { id: genId('tx'), type: 'income', description: 'Salário', amount: 5400, category: 'Salário', emoji: '💰', date: mkDate(m1.year, m1.month, 5) },
    { id: genId('tx'), type: 'income', description: 'Salário', amount: 5400, category: 'Salário', emoji: '💰', date: mkDate(m2.year, m2.month, 5) },
    { id: genId('tx'), type: 'income', description: 'Projeto freelance', amount: 900, category: 'Freelance', emoji: '💻', date: mkDate(m0.year, m0.month, 14) },
    { id: genId('tx'), type: 'expense', description: 'Aluguel', amount: 1450, category: 'Moradia', emoji: '🏠', date: mkDate(m0.year, m0.month, 8) },
    { id: genId('tx'), type: 'expense', description: 'Aluguel', amount: 1450, category: 'Moradia', emoji: '🏠', date: mkDate(m1.year, m1.month, 8) },
    { id: genId('tx'), type: 'expense', description: 'Aluguel', amount: 1450, category: 'Moradia', emoji: '🏠', date: mkDate(m2.year, m2.month, 8) },
    { id: genId('tx'), type: 'expense', description: 'Feira e mercado', amount: 380, category: 'Alimentação', emoji: '🍔', date: mkDate(m0.year, m0.month, 10) },
    { id: genId('tx'), type: 'expense', description: 'Uber do mês', amount: 210, category: 'Transporte', emoji: '🚗', date: mkDate(m0.year, m0.month, 12) },
    { id: genId('tx'), type: 'expense', description: 'Academia', amount: 120, category: 'Saúde', emoji: '💊', date: mkDate(m0.year, m0.month, 3) },
    { id: genId('tx'), type: 'expense', description: 'Cinema', amount: 90, category: 'Lazer', emoji: '🎮', date: mkDate(m1.year, m1.month, 20) },
  ];

  const cardPurchases = [
    { id: genId('cp'), cardId: cards[0].id, description: 'Notebook novo', amount: 3600, installments: 6, category: 'Compras', emoji: '🛍️', purchaseDate: mkDate(m1.year, m1.month, 15) },
    { id: genId('cp'), cardId: cards[0].id, description: 'Streaming anual', amount: 480, installments: 4, category: 'Assinaturas', emoji: '📱', purchaseDate: mkDate(m0.year, m0.month, 2) },
    { id: genId('cp'), cardId: cards[1].id, description: 'Viagem de fim de ano', amount: 2400, installments: 8, category: 'Lazer', emoji: '🎮', purchaseDate: mkDate(m0.year, m0.month, 18) },
  ];

  return { cards, transactions, cardPurchases };
}

/* =========================================================
   SMALL UI PRIMITIVES
========================================================= */
const inputStyle = {
  width: '100%', padding: '10px 12px', borderRadius: 10, border: `1px solid ${COLORS.border}`,
  fontSize: 14, fontFamily: 'inherit', color: COLORS.text, background: '#FBFCFD', outline: 'none', boxSizing: 'border-box',
};
const labelStyle = { fontSize: 12.5, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' };
const cardBase = { background: COLORS.card, borderRadius: 16, border: `1px solid ${COLORS.border}`, boxShadow: COLORS.shadow };

function Field({ label, children }) {
  return <div style={{ marginBottom: 14 }}><span style={labelStyle}>{label}</span>{children}</div>;
}

function PrimaryButton({ children, onClick, type = 'button', full, style }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{
        background: COLORS.green, color: '#fff', border: 'none', borderRadius: 10,
        padding: '11px 20px', fontSize: 14, fontWeight: 700, cursor: 'pointer',
        width: full ? '100%' : 'auto', fontFamily: 'inherit', letterSpacing: 0.1,
        boxShadow: '0 2px 8px rgba(14,159,110,0.28)', transition: 'transform 0.1s, background 0.15s', ...style,
      }}
      onMouseDown={e => e.currentTarget.style.transform = 'scale(0.98)'}
      onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
    >{children}</button>
  );
}

function SegButton({ active, onClick, children, activeColor }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1, padding: '10px 14px', borderRadius: 10, border: 'none', cursor: 'pointer',
        fontFamily: 'inherit', fontWeight: 700, fontSize: 13.5,
        background: active ? (activeColor || COLORS.green) : 'transparent',
        color: active ? '#fff' : COLORS.textMuted, transition: 'all 0.15s',
      }}
    >{children}</button>
  );
}

function IconBtn({ onClick, title, danger }) {
  return (
    <button onClick={onClick} title={title} style={{
      border: 'none', background: 'transparent', cursor: 'pointer', color: danger ? COLORS.red : COLORS.textFaint,
      fontSize: 15, padding: 6, borderRadius: 8, lineHeight: 1,
    }}>✕</button>
  );
}

/* =========================================================
   SPARKLINE (pure SVG)
========================================================= */
function Sparkline({ data, color, width = 100, height = 32 }) {
  if (!data.length) return null;
  const max = Math.max(...data, 0);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const step = width / (data.length - 1 || 1);
  const points = data.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / range) * (height - 4) - 2;
    return `${x},${y}`;
  });
  const last = points[points.length - 1].split(',');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}>
      <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} />
    </svg>
  );
}

/* =========================================================
   BANK CARD (gradient visual)
========================================================= */
function BankCard({ card, used, onDelete, compact }) {
  const pct = Math.min(100, (used / (card.limit || 1)) * 100);
  const masked = card.id.slice(-4).toUpperCase();
  return (
    <div style={{
      minWidth: compact ? 220 : 260, height: compact ? 130 : 150, borderRadius: 18, padding: 18,
      background: makeGradient(card.color), color: '#fff', position: 'relative', overflow: 'hidden',
      boxShadow: `0 10px 24px -8px ${card.color}88`, flexShrink: 0,
    }}>
      <div style={{
        position: 'absolute', top: -40, right: -40, width: 140, height: 140, borderRadius: '50%',
        background: 'rgba(255,255,255,0.10)',
      }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 600 }}>Cartão de crédito</div>
          <div style={{ fontSize: 15.5, fontWeight: 800, marginTop: 2 }}>{card.name}</div>
        </div>
        {onDelete && <button onClick={onDelete} style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#fff', borderRadius: 8, width: 26, height: 26, cursor: 'pointer', fontSize: 13 }}>✕</button>}
      </div>
      <div style={{ marginTop: compact ? 14 : 20, fontSize: 15, letterSpacing: 3, opacity: 0.85, fontWeight: 600 }}>•••• •••• •••• {masked}</div>
      <div style={{ position: 'absolute', bottom: 16, left: 18, right: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, opacity: 0.9, marginBottom: 5, fontWeight: 600 }}>
          <span>Usado: {formatBRL(used)}</span>
          <span>Limite: {formatBRL(card.limit)}</span>
        </div>
        <div style={{ height: 5, background: 'rgba(255,255,255,0.28)', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: '#fff', borderRadius: 4 }} />
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   BAR CHART (categories) — pure SVG
========================================================= */
function CategoryBarChart({ items }) {
  if (!items.length) return <EmptyState text="Nenhum gasto neste mês ainda." />;
  const max = Math.max(...items.map(i => i.value), 1);
  return (
    <div>
      {items.map((it, idx) => (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{ width: 120, fontSize: 13, color: COLORS.text, fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
            <span>{it.emoji}</span><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.category}</span>
          </div>
          <div style={{ flex: 1, background: COLORS.bg, borderRadius: 6, height: 14, overflow: 'hidden' }}>
            <div style={{
              width: `${(it.value / max) * 100}%`, height: '100%',
              background: `linear-gradient(90deg, ${COLORS.green}, ${COLORS.greenDark})`, borderRadius: 6,
              transition: 'width 0.4s ease',
            }} />
          </div>
          <div style={{ width: 90, textAlign: 'right', fontSize: 13, fontWeight: 700, color: COLORS.text, flexShrink: 0 }}>{formatBRL(it.value)}</div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ text, emoji = '🗂️' }) {
  return (
    <div style={{ textAlign: 'center', padding: '30px 10px', color: COLORS.textFaint }}>
      <div style={{ fontSize: 26, marginBottom: 6 }}>{emoji}</div>
      <div style={{ fontSize: 13.5 }}>{text}</div>
    </div>
  );
}

/* =========================================================
   SIDEBAR
========================================================= */
const NAV_ITEMS = [
  { key: 'overview', label: 'Visão Geral', icon: '📊' },
  { key: 'launch', label: 'Lançar', icon: '➕' },
  { key: 'cards', label: 'Cartões', icon: '💳' },
  { key: 'history', label: 'Histórico', icon: '📜' },
  { key: 'tips', label: 'Dicas', icon: '💡' },
];

function Sidebar({ active, onChange }) {
  return (
    <div style={{
      width: 232, minHeight: '100vh', background: COLORS.sidebarBg, color: '#fff',
      padding: '26px 16px', boxSizing: 'border-box', position: 'sticky', top: 0, alignSelf: 'flex-start',
      display: 'flex', flexDirection: 'column', flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', marginBottom: 34 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 10, background: COLORS.green,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 800,
        }}>💸</div>
        <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: -0.3 }}>Finanças+</div>
      </div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {NAV_ITEMS.map(item => (
          <button key={item.key} onClick={() => onChange(item.key)} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '11px 12px', borderRadius: 10,
            border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
            background: active === item.key ? COLORS.sidebarActive : 'transparent',
            color: active === item.key ? '#fff' : 'rgba(255,255,255,0.62)',
            fontSize: 14, fontWeight: active === item.key ? 700 : 500,
            borderLeft: active === item.key ? `3px solid ${COLORS.green}` : '3px solid transparent',
            transition: 'all 0.15s',
          }}>
            <span style={{ fontSize: 16 }}>{item.icon}</span>{item.label}
          </button>
        ))}
      </nav>
      <div style={{ marginTop: 'auto', padding: '14px 10px', borderTop: `1px solid ${COLORS.sidebarBorder}`, fontSize: 11.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.5 }}>
        Dados salvos automaticamente no seu navegador.
      </div>
    </div>
  );
}

/* =========================================================
   MONTH SELECTOR
========================================================= */
function MonthSelector({ month, year, onChange }) {
  const go = delta => {
    const d = addMonths(year, month, 1, delta);
    onChange(d.month, d.year);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <button onClick={() => go(-1)} style={navBtnStyle}>‹</button>
      <div style={{
        minWidth: 168, textAlign: 'center', fontWeight: 700, fontSize: 15, color: COLORS.text,
        background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: '9px 14px',
      }}>{MONTHS[month]} {year}</div>
      <button onClick={() => go(1)} style={navBtnStyle}>›</button>
    </div>
  );
}
const navBtnStyle = {
  width: 34, height: 34, borderRadius: 9, border: `1px solid ${COLORS.border}`, background: COLORS.card,
  cursor: 'pointer', fontSize: 17, color: COLORS.text, fontWeight: 700, lineHeight: 1,
};

/* =========================================================
   SUMMARY CARD
========================================================= */
function SummaryCard({ title, value, icon, color, spark, sparkData, deltaLabel }) {
  return (
    <div style={{ ...cardBase, padding: 20, flex: 1, minWidth: 220 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.textMuted, fontWeight: 600, marginBottom: 6 }}>{icon} {title}</div>
          <div style={{ fontSize: 23, fontWeight: 800, color: COLORS.text, letterSpacing: -0.5 }}>{formatBRL(value)}</div>
          {deltaLabel && <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 4 }}>{deltaLabel}</div>}
        </div>
        <Sparkline data={sparkData} color={color} />
      </div>
    </div>
  );
}

/* =========================================================
   CASH FORM (Receita / Gasto à vista)
========================================================= */
function CashForm({ onAdd }) {
  const [type, setType] = useState('expense');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  useEffect(() => { setCategory(categories[0]); }, [type]);

  const submit = e => {
    e.preventDefault();
    const val = parseFloat(amount);
    if (!description.trim() || !val || val <= 0) return;
    onAdd({ id: genId('tx'), type, description: description.trim(), amount: val, category: category.name, emoji: category.emoji, date });
    setDescription(''); setAmount('');
  };

  return (
    <form onSubmit={submit} style={{ ...cardBase, padding: 22 }}>
      <div style={{ fontSize: 15.5, fontWeight: 800, color: COLORS.text, marginBottom: 16 }}>💵 Receita ou gasto à vista</div>
      <div style={{ display: 'flex', gap: 8, background: COLORS.bg, borderRadius: 12, padding: 4, marginBottom: 16 }}>
        <SegButton active={type === 'income'} onClick={() => setType('income')} activeColor={COLORS.green}>↗ Receita</SegButton>
        <SegButton active={type === 'expense'} onClick={() => setType('expense')} activeColor={COLORS.red}>↘ Gasto</SegButton>
      </div>
      <Field label="Descrição">
        <input style={inputStyle} value={description} onChange={e => setDescription(e.target.value)} placeholder={type === 'income' ? 'Ex: Salário de julho' : 'Ex: Mercado da semana'} />
      </Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Valor (R$)">
            <input style={inputStyle} type="number" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Data">
            <input style={inputStyle} type="date" value={date} onChange={e => setDate(e.target.value)} />
          </Field>
        </div>
      </div>
      <Field label="Categoria">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {categories.map(c => (
            <button type="button" key={c.name} onClick={() => setCategory(c)} style={{
              padding: '7px 12px', borderRadius: 20, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
              border: `1.5px solid ${category.name === c.name ? COLORS.green : COLORS.border}`,
              background: category.name === c.name ? COLORS.greenBg : '#fff',
              color: category.name === c.name ? COLORS.greenDark : COLORS.textMuted,
            }}>{c.emoji} {c.name}</button>
          ))}
        </div>
      </Field>
      <PrimaryButton type="submit" full style={{ marginTop: 6, background: type === 'income' ? COLORS.green : COLORS.red, boxShadow: 'none' }}>
        {type === 'income' ? 'Adicionar receita' : 'Adicionar gasto'}
      </PrimaryButton>
    </form>
  );
}

/* =========================================================
   CARD PURCHASE FORM (Compra parcelada)
========================================================= */
function CardPurchaseForm({ cards, onAdd }) {
  const [cardId, setCardId] = useState(cards[0]?.id || '');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [installments, setInstallments] = useState(1);
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => { if (!cardId && cards[0]) setCardId(cards[0].id); }, [cards]);

  const val = parseFloat(amount) || 0;
  const installValue = installments > 0 ? val / installments : 0;

  const submit = e => {
    e.preventDefault();
    if (!cardId || !description.trim() || val <= 0 || installments < 1) return;
    onAdd({ id: genId('cp'), cardId, description: description.trim(), amount: val, installments: Number(installments), category: category.name, emoji: category.emoji, purchaseDate });
    setDescription(''); setAmount(''); setInstallments(1);
  };

  if (!cards.length) {
    return (
      <div style={{ ...cardBase, padding: 22 }}>
        <div style={{ fontSize: 15.5, fontWeight: 800, color: COLORS.text, marginBottom: 10 }}>💳 Compra no cartão</div>
        <EmptyState text="Cadastre um cartão na aba Cartões antes de lançar uma compra." emoji="💳" />
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ ...cardBase, padding: 22 }}>
      <div style={{ fontSize: 15.5, fontWeight: 800, color: COLORS.text, marginBottom: 16 }}>💳 Compra no cartão (parcelada)</div>
      <Field label="Cartão">
        <select style={inputStyle} value={cardId} onChange={e => setCardId(e.target.value)}>
          {cards.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Descrição">
        <input style={inputStyle} value={description} onChange={e => setDescription(e.target.value)} placeholder="Ex: Notebook novo" />
      </Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Valor total (R$)">
            <input style={inputStyle} type="number" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Parcelas">
            <input style={inputStyle} type="number" min="1" max="48" value={installments} onChange={e => setInstallments(e.target.value)} />
          </Field>
        </div>
      </div>
      <Field label="Data da compra">
        <input style={inputStyle} type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} />
      </Field>
      <Field label="Categoria">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {EXPENSE_CATEGORIES.map(c => (
            <button type="button" key={c.name} onClick={() => setCategory(c)} style={{
              padding: '7px 12px', borderRadius: 20, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
              border: `1.5px solid ${category.name === c.name ? COLORS.green : COLORS.border}`,
              background: category.name === c.name ? COLORS.greenBg : '#fff',
              color: category.name === c.name ? COLORS.greenDark : COLORS.textMuted,
            }}>{c.emoji} {c.name}</button>
          ))}
        </div>
      </Field>
      {val > 0 && installments > 0 && (
        <div style={{ background: COLORS.amberBg, border: `1px solid #FDE68A`, borderRadius: 10, padding: '10px 14px', fontSize: 13, color: COLORS.amber, marginBottom: 14, fontWeight: 600 }}>
          {installments}x de {formatBRL(installValue)} — distribuídas automaticamente nos próximos meses.
        </div>
      )}
      <PrimaryButton type="submit" full>Lançar compra parcelada</PrimaryButton>
    </form>
  );
}

/* =========================================================
   CARD FORM (novo cartão)
========================================================= */
function CardForm({ onAdd }) {
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('');
  const [color, setColor] = useState(CARD_COLOR_PRESETS[0]);

  const submit = e => {
    e.preventDefault();
    const val = parseFloat(limit);
    if (!name.trim() || !val || val <= 0) return;
    onAdd({ id: genId('card'), name: name.trim(), limit: val, color });
    setName(''); setLimit('');
  };

  return (
    <form onSubmit={submit} style={{ ...cardBase, padding: 22 }}>
      <div style={{ fontSize: 15.5, fontWeight: 800, color: COLORS.text, marginBottom: 16 }}>➕ Novo cartão</div>
      <Field label="Nome do cartão">
        <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Nubank Ultravioleta" />
      </Field>
      <Field label="Limite (R$)">
        <input style={inputStyle} type="number" step="0.01" min="0" value={limit} onChange={e => setLimit(e.target.value)} placeholder="0,00" />
      </Field>
      <Field label="Cor do cartão">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {CARD_COLOR_PRESETS.map(c => (
            <button type="button" key={c} onClick={() => setColor(c)} style={{
              width: 30, height: 30, borderRadius: '50%', background: c, cursor: 'pointer',
              border: color === c ? `3px solid ${COLORS.text}` : '3px solid transparent', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
            }} />
          ))}
          <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: 30, height: 30, border: 'none', borderRadius: '50%', cursor: 'pointer', padding: 0, background: 'none' }} />
        </div>
      </Field>
      <PrimaryButton type="submit" full>Cadastrar cartão</PrimaryButton>
    </form>
  );
}

/* =========================================================
   MAIN APP
========================================================= */
export default function App() {
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  // Na primeira visita (sem nada salvo ainda) usamos os dados de exemplo;
  // depois disso, tudo vem do localStorage.
  const seed = useMemo(() => buildSeed(), []);
  const [cards, setCards] = useState(() => loadFromStorage('cards', seed.cards));
  const [transactions, setTransactions] = useState(() => loadFromStorage('transactions', seed.transactions));
  const [cardPurchases, setCardPurchases] = useState(() => loadFromStorage('cardPurchases', seed.cardPurchases));
  const [savingsGoal, setSavingsGoal] = useState(() => loadFromStorage('savingsGoal', { target: 10000, saved: 3200 }));
  const [activeTab, setActiveTab] = useState('overview');

  // Salva cada pedaço do estado no localStorage sempre que ele mudar.
  useEffect(() => { saveToStorage('cards', cards); }, [cards]);
  useEffect(() => { saveToStorage('transactions', transactions); }, [transactions]);
  useEffect(() => { saveToStorage('cardPurchases', cardPurchases); }, [cardPurchases]);
  useEffect(() => { saveToStorage('savingsGoal', savingsGoal); }, [savingsGoal]);
  const [selMonth, setSelMonth] = useState(todayP.month);
  const [selYear, setSelYear] = useState(todayP.year);
  const [launchMode, setLaunchMode] = useState('cash');

  const allInstallments = useMemo(() => cardPurchases.flatMap(buildInstallments), [cardPurchases]);

  const forMonth = (arr, m, y) => arr.filter(x => x.month === m && x.year === y);

  const monthTotals = (m, y) => {
    const cash = forMonth(transactions, m, y);
    const inst = forMonth(allInstallments, m, y);
    const income = cash.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const cashExpense = cash.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const cardExpense = inst.reduce((s, t) => s + t.value, 0);
    const expense = cashExpense + cardExpense;
    return { income, expense, balance: income - expense, cashExpense, cardExpense };
  };

  const current = monthTotals(selMonth, selYear);
  const prevD = addMonths(selYear, selMonth, 1, -1);
  const prev = monthTotals(prevD.month, prevD.year);

  const last6 = useMemo(() => {
    const arr = [];
    for (let i = 5; i >= 0; i--) {
      const d = addMonths(selYear, selMonth, 1, -i);
      arr.push({ ...d, ...monthTotals(d.month, d.year) });
    }
    return arr;
  }, [selMonth, selYear, transactions, cardPurchases]);

  const categoryTotals = useMemo(() => {
    const map = {};
    forMonth(transactions, selMonth, selYear).filter(t => t.type === 'expense').forEach(t => {
      map[t.category] = map[t.category] || { category: t.category, emoji: t.emoji, value: 0 };
      map[t.category].value += t.amount;
    });
    forMonth(allInstallments, selMonth, selYear).forEach(t => {
      map[t.category] = map[t.category] || { category: t.category, emoji: t.emoji, value: 0 };
      map[t.category].value += t.value;
    });
    return Object.values(map).sort((a, b) => b.value - a.value).slice(0, 7);
  }, [transactions, allInstallments, selMonth, selYear]);

  const latestItems = useMemo(() => {
    const cash = forMonth(transactions, selMonth, selYear).map(t => ({
      key: t.id, day: parseDate(t.date).day, description: t.description, category: t.category, emoji: t.emoji,
      value: t.type === 'income' ? t.amount : -t.amount, isIncome: t.type === 'income',
    }));
    const inst = forMonth(allInstallments, selMonth, selYear).map(t => ({
      key: t.id, day: t.day, description: `${t.description} (${t.installmentNumber}/${t.totalInstallments})`,
      category: t.category, emoji: t.emoji, value: -t.value, isIncome: false, isCard: true,
    }));
    return [...cash, ...inst].sort((a, b) => b.day - a.day).slice(0, 7);
  }, [transactions, allInstallments, selMonth, selYear]);

  const futureCommitments = useMemo(() => {
    const arr = [];
    for (let i = 1; i <= 3; i++) {
      const d = addMonths(selYear, selMonth, 1, i);
      const total = forMonth(allInstallments, d.month, d.year).reduce((s, t) => s + t.value, 0);
      arr.push({ ...d, total });
    }
    return arr;
  }, [selMonth, selYear, allInstallments]);

  const usedLimit = cardId => allInstallments
    .filter(i => i.cardId === cardId && (i.year > todayP.year || (i.year === todayP.year && i.month >= todayP.month)))
    .reduce((s, i) => s + i.value, 0);

  const addTransaction = tx => setTransactions(prev => [...prev, tx]);
  const addCardPurchase = cp => setCardPurchases(prev => [...prev, cp]);
  const addCard = c => setCards(prev => [...prev, c]);
  const deleteTransaction = id => setTransactions(prev => prev.filter(t => t.id !== id));
  const deleteCardPurchase = id => setCardPurchases(prev => prev.filter(p => p.id !== id));
  const deleteCard = id => {
    setCards(prev => prev.filter(c => c.id !== id));
    setCardPurchases(prev => prev.filter(p => p.cardId !== id));
  };

  return (
    <div style={{ display: 'flex', background: COLORS.bg, minHeight: '100vh', fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <Sidebar active={activeTab} onChange={setActiveTab} />
      <div style={{ flex: 1, padding: '28px 36px 60px', maxWidth: 1180, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 26, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 21, fontWeight: 800, color: COLORS.text, letterSpacing: -0.4 }}>
              {NAV_ITEMS.find(n => n.key === activeTab)?.icon} {NAV_ITEMS.find(n => n.key === activeTab)?.label}
            </div>
            <div style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 2 }}>Acompanhe suas finanças mês a mês.</div>
          </div>
          <MonthSelector month={selMonth} year={selYear} onChange={(m, y) => { setSelMonth(m); setSelYear(y); }} />
        </div>

        {/* ---------------- VISÃO GERAL ---------------- */}
        {activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              <SummaryCard title="Receita do mês" value={current.income} icon="↗" color={COLORS.green} sparkData={last6.map(m => m.income)} deltaLabel={`Mês anterior: ${formatBRL(prev.income)}`} />
              <SummaryCard title="Gasto do mês" value={current.expense} icon="↘" color={COLORS.red} sparkData={last6.map(m => m.expense)} deltaLabel={`À vista ${formatBRL(current.cashExpense)} · Cartão ${formatBRL(current.cardExpense)}`} />
              <SummaryCard title="Saldo do mês" value={current.balance} icon="⚖️" color={current.balance >= 0 ? COLORS.green : COLORS.red} sparkData={last6.map(m => m.balance)} deltaLabel={current.balance >= 0 ? 'Mês positivo' : 'Mês no vermelho'} />
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <PrimaryButton onClick={() => { setLaunchMode('cash'); setActiveTab('launch'); }}>+ Receita</PrimaryButton>
              <PrimaryButton onClick={() => { setLaunchMode('cash'); setActiveTab('launch'); }} style={{ background: COLORS.red, boxShadow: 'none' }}>+ Gasto</PrimaryButton>
              <PrimaryButton onClick={() => { setLaunchMode('card'); setActiveTab('launch'); }} style={{ background: COLORS.text, boxShadow: 'none' }}>+ Compra no cartão</PrimaryButton>
            </div>

            {cards.length > 0 && (
              <div>
                <SectionTitle text="Seus cartões" />
                <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 6 }}>
                  {cards.map(c => <BankCard key={c.id} card={c} used={usedLimit(c.id)} compact />)}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'stretch' }}>
              <div style={{ ...cardBase, padding: 22, flex: '1 1 320px' }}>
                <SectionTitle text="Gastos por categoria" />
                <CategoryBarChart items={categoryTotals} />
              </div>
              <div style={{ ...cardBase, padding: 22, flex: '1 1 260px' }}>
                <SectionTitle text="🎯 Meta de poupança" />
                <SavingsGoalEditor goal={savingsGoal} onChange={setSavingsGoal} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'stretch' }}>
              <div style={{ ...cardBase, padding: 22, flex: '1.3 1 340px' }}>
                <SectionTitle text="Últimas movimentações" />
                {latestItems.length === 0 && <EmptyState text="Nenhuma movimentação neste mês." />}
                {latestItems.map(it => (
                  <div key={it.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: `1px solid ${COLORS.bg}` }}>
                    <div style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{it.emoji}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: COLORS.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.description}</div>
                      <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{it.category}{it.isCard ? ' · cartão' : ''} · dia {it.day}</div>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: it.isIncome ? COLORS.green : COLORS.red, flexShrink: 0 }}>
                      {it.isIncome ? '+' : '-'}{formatBRL(Math.abs(it.value))}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ ...cardBase, padding: 22, flex: '1 1 260px', background: COLORS.amberBg, border: `1px solid #FDE68A` }}>
                <SectionTitle text="⏳ Compromissos futuros" color={COLORS.amber} />
                <div style={{ fontSize: 12.5, color: COLORS.amber, marginBottom: 12, lineHeight: 1.5 }}>
                  Parcelas de cartão já comprometidas nos próximos meses.
                </div>
                {futureCommitments.map((f, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: i < 2 ? '1px solid #FDE68A' : 'none' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: COLORS.text }}>{MONTHS[f.month]} {f.year}</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: COLORS.amber }}>{formatBRL(f.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- LANÇAR ---------------- */}
        {activeTab === 'launch' && (
          <div>
            <div style={{ display: 'flex', gap: 8, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 4, marginBottom: 20, maxWidth: 420 }}>
              <SegButton active={launchMode === 'cash'} onClick={() => setLaunchMode('cash')}>💵 À vista</SegButton>
              <SegButton active={launchMode === 'card'} onClick={() => setLaunchMode('card')}>💳 Cartão parcelado</SegButton>
            </div>
            <div style={{ maxWidth: 480 }}>
              {launchMode === 'cash'
                ? <CashForm onAdd={addTransaction} />
                : <CardPurchaseForm cards={cards} onAdd={addCardPurchase} />}
            </div>
          </div>
        )}

        {/* ---------------- CARTÕES ---------------- */}
        {activeTab === 'cards' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 500px' }}>
                <SectionTitle text="Cartões cadastrados" />
                {cards.length === 0 && <EmptyState text="Nenhum cartão cadastrado ainda." emoji="💳" />}
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {cards.map(c => <BankCard key={c.id} card={c} used={usedLimit(c.id)} onDelete={() => deleteCard(c.id)} />)}
                </div>
              </div>
              <div style={{ flex: '0 1 320px', minWidth: 280 }}>
                <SectionTitle text="&nbsp;" />
                <CardForm onAdd={addCard} />
              </div>
            </div>

            {cards.length > 0 && (
              <div>
                <SectionTitle text="Timeline de parcelas por cartão" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {cards.map(c => <CardTimeline key={c.id} card={c} allInstallments={allInstallments} startMonth={selMonth} startYear={selYear} />)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------- HISTÓRICO ---------------- */}
        {activeTab === 'history' && (
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ ...cardBase, padding: 22, flex: '1 1 400px' }}>
              <SectionTitle text="💵 Transações à vista" />
              <HistoryCashList items={forMonth(transactions, selMonth, selYear)} onDelete={deleteTransaction} />
            </div>
            <div style={{ ...cardBase, padding: 22, flex: '1 1 400px' }}>
              <SectionTitle text="💳 Parcelas do cartão" />
              <HistoryCardList items={forMonth(allInstallments, selMonth, selYear)} cards={cards} onDelete={deleteCardPurchase} />
            </div>
          </div>
        )}

        {/* ---------------- DICAS ---------------- */}
        {activeTab === 'tips' && <TipsTab income={current.income} avgExpense={(last6.reduce((s, m) => s + m.expense, 0) / 6) || 0} />}

      </div>
    </div>
  );
}

function SectionTitle({ text, color }) {
  return <div style={{ fontSize: 14.5, fontWeight: 800, color: color || COLORS.text, marginBottom: 14 }}>{text}</div>;
}

/* =========================================================
   SAVINGS GOAL EDITOR
========================================================= */
function SavingsGoalEditor({ goal, onChange }) {
  const pct = Math.min(100, (goal.saved / (goal.target || 1)) * 100);
  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1 }}>
          <span style={labelStyle}>Meta (R$)</span>
          <input style={inputStyle} type="number" min="0" value={goal.target} onChange={e => onChange({ ...goal, target: parseFloat(e.target.value) || 0 })} />
        </div>
        <div style={{ flex: 1 }}>
          <span style={labelStyle}>Guardado (R$)</span>
          <input style={inputStyle} type="number" min="0" value={goal.saved} onChange={e => onChange({ ...goal, saved: parseFloat(e.target.value) || 0 })} />
        </div>
      </div>
      <div style={{ height: 10, background: COLORS.bg, borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: `linear-gradient(90deg, ${COLORS.green}, ${COLORS.greenDark})`, borderRadius: 6, transition: 'width 0.4s' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12.5, color: COLORS.textMuted, fontWeight: 600 }}>
        <span>{pct.toFixed(0)}% concluído</span>
        <span>Faltam {formatBRL(Math.max(0, goal.target - goal.saved))}</span>
      </div>
    </div>
  );
}

/* =========================================================
   CARD TIMELINE
========================================================= */
function CardTimeline({ card, allInstallments, startMonth, startYear }) {
  const months = [];
  for (let i = 0; i < 6; i++) months.push(addMonths(startYear, startMonth, 1, i));
  const totals = months.map(d => allInstallments.filter(x => x.cardId === card.id && x.month === d.month && x.year === d.year).reduce((s, x) => s + x.value, 0));
  const max = Math.max(...totals, 1);
  return (
    <div style={{ ...cardBase, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <div style={{ width: 12, height: 12, borderRadius: '50%', background: card.color }} />
        <div style={{ fontWeight: 700, fontSize: 14, color: COLORS.text }}>{card.name}</div>
      </div>
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', height: 110 }}>
        {months.map((d, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.text }}>{totals[i] > 0 ? formatBRL(totals[i]) : ''}</div>
            <div style={{
              width: '70%', height: Math.max(6, (totals[i] / max) * 70), borderRadius: 6,
              background: totals[i] > 0 ? makeGradient(card.color) : COLORS.bg,
            }} />
            <div style={{ fontSize: 11, color: COLORS.textMuted, fontWeight: 600 }}>{MONTHS_SHORT[d.month]}/{String(d.year).slice(2)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   HISTORY LISTS
========================================================= */
function HistoryCashList({ items, onDelete }) {
  const sorted = [...items].sort((a, b) => parseDate(b.date).day - parseDate(a.date).day);
  if (!sorted.length) return <EmptyState text="Nenhuma transação à vista neste mês." />;
  return (
    <div>
      {sorted.map(t => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${COLORS.bg}` }}>
          <div style={{ width: 34, height: 34, borderRadius: 9, background: t.type === 'income' ? COLORS.greenBg : COLORS.redLight, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{t.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{t.description}</div>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{t.category} · {String(parseDate(t.date).day).padStart(2, '0')}/{String(t.date.slice(5, 7))}</div>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: t.type === 'income' ? COLORS.green : COLORS.red }}>{t.type === 'income' ? '+' : '-'}{formatBRL(t.amount)}</div>
          <IconBtn onClick={() => onDelete(t.id)} title="Excluir" danger />
        </div>
      ))}
    </div>
  );
}

function HistoryCardList({ items, cards, onDelete }) {
  if (!items.length) return <EmptyState text="Nenhuma parcela de cartão neste mês." />;
  return (
    <div>
      {items.map(t => {
        const card = cards.find(c => c.id === t.cardId);
        return (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${COLORS.bg}` }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{t.emoji}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{t.description} <span style={{ color: COLORS.textFaint, fontWeight: 500 }}>({t.installmentNumber}/{t.totalInstallments})</span></div>
              <div style={{ fontSize: 11.5, color: COLORS.textFaint, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: card?.color || COLORS.textFaint, display: 'inline-block' }} />
                {card?.name || 'Cartão removido'}
              </div>
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.red }}>-{formatBRL(t.value)}</div>
            <IconBtn onClick={() => onDelete(t.purchaseId)} title="Excluir compra inteira" danger />
          </div>
        );
      })}
    </div>
  );
}

/* =========================================================
   TIPS TAB
========================================================= */
function TipsTab({ income, avgExpense }) {
  const has = income > 0;
  const needs = income * 0.5, wants = income * 0.3, savings = income * 0.2;
  const emergency = avgExpense * 6;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 860 }}>
      <div style={{ ...cardBase, padding: 24 }}>
        <SectionTitle text="📐 Regra 50-30-20" />
        <p style={{ fontSize: 13.5, color: COLORS.textMuted, lineHeight: 1.6, marginTop: 0 }}>
          Divida sua renda mensal líquida em três partes: 50% para necessidades essenciais, 30% para desejos pessoais e 20% para poupança e investimentos. É um ponto de partida simples para organizar o orçamento sem precisar controlar cada centavo.
        </p>
        <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
          {[
            { label: 'Necessidades', pct: '50%', value: needs, color: COLORS.green, desc: 'Moradia, contas, alimentação' },
            { label: 'Desejos', pct: '30%', value: wants, color: COLORS.amber, desc: 'Lazer, compras, assinaturas' },
            { label: 'Poupança/Investimentos', pct: '20%', value: savings, color: '#2563EB', desc: 'Reserva e investimentos' },
          ].map((b, i) => (
            <div key={i} style={{ flex: '1 1 200px', borderRadius: 12, padding: 16, background: COLORS.bg }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: b.color, marginBottom: 4 }}>{b.pct} · {b.label}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: COLORS.text }}>{has ? formatBRL(b.value) : '—'}</div>
              <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 3 }}>{b.desc}</div>
            </div>
          ))}
        </div>
        {!has && <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 12 }}>Lance uma receita no mês selecionado para ver os valores sugeridos aqui.</div>}
      </div>

      <div style={{ ...cardBase, padding: 24 }}>
        <SectionTitle text="🛟 Fundo de emergência" />
        <p style={{ fontSize: 13.5, color: COLORS.textMuted, lineHeight: 1.6, marginTop: 0 }}>
          O ideal é manter de 6 a 12 meses do seu custo de vida guardados em um lugar de fácil acesso e baixo risco, como um CDB com liquidez diária ou um fundo de renda fixa simples. Esse valor te protege de imprevistos como perda de renda ou emergências médicas, sem precisar recorrer a dívidas caras.
        </p>
        <div style={{ background: COLORS.greenBg, borderRadius: 12, padding: 16, marginTop: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.greenDark }}>Com base na sua média de gastos dos últimos 6 meses</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: COLORS.text, marginTop: 4 }}>{avgExpense > 0 ? formatBRL(emergency) : '—'}</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 3 }}>Equivalente a 6 meses de despesas médias</div>
        </div>
      </div>

      <div style={{ ...cardBase, padding: 24 }}>
        <SectionTitle text="🌱 Como investir com pouco" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['Tesouro Selic', 'Investimento de baixo risco do governo, boa opção para começar e para o fundo de emergência.'],
            ['CDB com liquidez diária', 'Rende próximo ao CDI e costuma ter proteção do FGC até certo limite.'],
            ['Fundos de índice (ETFs)', 'Permitem investir em uma cesta diversificada de ações com um valor pequeno.'],
            ['Aportes mensais automáticos', 'Programar uma transferência automática no dia do salário evita que a poupança dependa de força de vontade.'],
            ['Evite dívidas de cartão rotativo', 'Os juros do rotativo estão entre os mais altos do mercado — priorize sempre quitar a fatura integral.'],
          ].map(([t, d], i) => (
            <div key={i} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: i < 4 ? `1px solid ${COLORS.bg}` : 'none' }}>
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: COLORS.greenBg, color: COLORS.greenDark, fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.text }}>{t}</div>
                <div style={{ fontSize: 12.5, color: COLORS.textMuted, marginTop: 2, lineHeight: 1.5 }}>{d}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 16, lineHeight: 1.5 }}>
          Este conteúdo é educativo e não substitui a orientação de um profissional certificado de investimentos.
        </div>
      </div>
    </div>
  );
}
